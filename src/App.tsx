import { useCallback, useEffect, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { api } from './lib/api';
import { PublicLayout, type PublicRoute } from './components/Layout';
import { FeelTheTasteIntro, type IntroEntryMode } from './components/FeelTheTasteIntro';
import { shouldTriggerScrollBackToIntro } from './utils/introSequence';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import type {
  AdminGalleryItem,
  AdminReview,
  AdminSession,
  MenuCategory,
  MenuItem,
  PublicSiteConfig,
  RestaurantSettings,
} from './types/restaurant';

gsap.registerPlugin(ScrollTrigger);

function normalizeRoute(pathname: string): PublicRoute {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  if (cleaned === '/menu' || cleaned === '/about' || cleaned === '/contact' || cleaned === '/admin') {
    return cleaned;
  }
  return '/';
}

function shouldAutoPlayIntro(): boolean {
  if (typeof window === 'undefined') return false;
  if (normalizeRoute(window.location.pathname) !== '/') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('skipIntro') === '1') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return true;
}

export default function App() {
  const [route, setRoute] = useState<PublicRoute>(() => normalizeRoute(window.location.pathname));
  const [showIntro, setShowIntro] = useState<boolean>(() => shouldAutoPlayIntro());
  const [introMode, setIntroMode] = useState<IntroEntryMode>('auto');
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [publicConfig, setPublicConfig] = useState<PublicSiteConfig | null>(null);
  const [menuCategories, setMenuCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [featuredDishes, setFeaturedDishes] = useState<MenuItem[]>([]);
  const [publicReviews, setPublicReviews] = useState<AdminReview[]>([]);
  const [publicGallery, setPublicGallery] = useState<AdminGalleryItem[]>([]);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Admin session is stored strictly in React memory (never localStorage)
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);

  const loadPublicData = useCallback(async (attempt = 0) => {
    try {
      const [settingsRes, menuRes, configRes, reviewsRes, galleryRes] = await Promise.allSettled([
        api.getSettings(),
        api.getPublicMenu(),
        api.getPublicConfig(),
        api.getPublicReviews(),
        api.getPublicGallery(),
      ]);

      if (settingsRes.status === 'fulfilled') setSettings(settingsRes.value);
      if (configRes.status === 'fulfilled') setPublicConfig(configRes.value);
      if (reviewsRes.status === 'fulfilled') setPublicReviews(reviewsRes.value);
      if (galleryRes.status === 'fulfilled') setPublicGallery(galleryRes.value);

      if (menuRes.status === 'fulfilled') {
        const menuData = menuRes.value;
        setMenuCategories(menuData.categories);
        setMenuItems(menuData.items);
        const featured = menuData.items.filter((item) => item.is_featured && item.is_available);
        const remainingAvailable = menuData.items.filter(
          (item) => item.is_available && !featured.some((f) => f.id === item.id)
        );
        const unavailable = menuData.items.filter((item) => !item.is_available);
        const showcaseList = [...featured, ...remainingAvailable, ...unavailable].slice(0, 4);
        setFeaturedDishes(showcaseList);
      } else if (attempt < 2) {
        window.setTimeout(() => {
          void loadPublicData(attempt + 1);
        }, 700);
      }
    } catch (err) {
      console.error('Failed to load initial restaurant data:', err);
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  // Listen for browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Listen for Google Maps Demo Key quota exceeded events
  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Lenis smooth scrolling synchronized with GSAP ScrollTrigger on public routes
  useEffect(() => {
    if (route === '/admin' || showIntro) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [route, showIntro]);

  // Allow scrolling up at the top of Home to glide smoothly back to the intro
  useEffect(() => {
    if (route !== '/' || showIntro) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let lastNonZeroScrollAt = window.scrollY > 2 ? performance.now() : 0;
    let accumulatedUpDelta = 0;
    let touchStartY = 0;

    const onScroll = () => {
      if (window.scrollY > 2) {
        lastNonZeroScrollAt = performance.now();
        accumulatedUpDelta = 0;
      }
    };

    const tryReturnToIntro = () => {
      const elapsed = performance.now() - lastNonZeroScrollAt;
      if (
        shouldTriggerScrollBackToIntro({
          scrollY: window.scrollY,
          accumulatedUpDelta,
          msSinceLastNonZeroScroll: elapsed,
        })
      ) {
        accumulatedUpDelta = 0;
        setIntroMode('reverse');
        setShowIntro(true);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (window.scrollY > 2 || e.deltaY >= 0) {
        accumulatedUpDelta = 0;
        return;
      }
      accumulatedUpDelta += Math.abs(e.deltaY);
      tryReturnToIntro();
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0]?.clientY ?? 0;
      accumulatedUpDelta = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (window.scrollY > 2) {
        accumulatedUpDelta = 0;
        return;
      }
      const currentY = e.touches[0]?.clientY ?? touchStartY;
      const pullDown = currentY - touchStartY;
      if (pullDown > 0) {
        accumulatedUpDelta = pullDown;
        tryReturnToIntro();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [route, showIntro]);

  const navigate = useCallback(
    (next: PublicRoute) => {
      if (next !== route) {
        window.history.pushState({}, '', next);
        setRoute(next);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [route]
  );

  const handleSettingsUpdated = useCallback((updated: RestaurantSettings) => {
    setSettings(updated);
  }, []);

  const handleBackFromAdmin = useCallback(() => {
    void loadPublicData();
    navigate('/');
  }, [loadPublicData, navigate]);

  const handleReplayIntro = useCallback(() => {
    navigate('/');
    setIntroMode('auto');
    setShowIntro(true);
  }, [navigate]);

  return (
    <>
      {showIntro && route !== '/admin' && (
        <FeelTheTasteIntro
          initialMode={introMode}
          onComplete={() => setShowIntro(false)}
        />
      )}

      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {route === '/admin' ? (
        <AdminDashboard
          session={adminSession}
          onSessionChange={setAdminSession}
          settings={settings}
          onSettingsUpdated={handleSettingsUpdated}
          onBackToSite={handleBackFromAdmin}
        />
      ) : (
        <PublicLayout
          currentPath={route}
          onNavigate={navigate}
          onReplayIntro={handleReplayIntro}
          settings={settings}
          adminSession={adminSession}
          onAdminAuthenticated={(nextSession) => {
            setAdminSession(nextSession);
            navigate('/admin');
          }}
        >
          {route === '/' && (
            <HomePage
              settings={settings}
              publicConfig={publicConfig}
              featuredDishes={featuredDishes}
              allMenuItems={menuItems}
              reviews={publicReviews}
              galleryItems={publicGallery}
              onNavigate={navigate}
              introVisible={showIntro}
            />
          )}
          {route === '/menu' && (
            <MenuPage
              onNavigate={navigate}
              initialCategories={menuCategories}
              initialItems={menuItems}
              publicConfig={publicConfig}
            />
          )}
          {route === '/about' && <AboutPage settings={settings} onNavigate={navigate} />}
          {route === '/contact' && (
            <ContactPage
              settings={settings}
              publicConfig={publicConfig}
              menuItems={menuItems}
            />
          )}
        </PublicLayout>
      )}
    </>
  );
}

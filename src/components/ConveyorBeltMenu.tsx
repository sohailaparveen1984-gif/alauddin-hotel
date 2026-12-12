import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import {
  computeBeltDashOffset,
  computePlatePose,
  computeStadiumPerimeter,
  getDishRingTheme,
  wrapUnit,
} from '../utils/conveyorBeltMath';
import type { MenuItem } from '../types/restaurant';

interface ConveyorBeltMenuProps {
  items: MenuItem[];
  highlightedIds?: Set<string> | null;
  focusDishId?: string | null;
  onReserveDish: (dish?: MenuItem) => void;
  onOrderDish?: (dish: MenuItem) => void;
  autoPlay?: boolean;
  eyebrow?: string;
  heading?: string;
  compactHeading?: boolean;
  headerAction?: React.ReactNode;
}

const SLAT_COUNT = 32;
const VIEW_W = 1000;
const VIEW_H = 480;
const STRAIGHT_LEN = 420;
const TRACK_RADIUS = 122;
const SLAT_CENTER_RADIUS = 121;
const TRACK_PERIMETER = computeStadiumPerimeter(STRAIGHT_LEN, SLAT_CENTER_RADIUS);
const SLAT_STEP = TRACK_PERIMETER / SLAT_COUNT;
const SLAT_DASH_ARRAY = `2.2 ${(SLAT_STEP - 2.2).toFixed(4)}`;

export const ConveyorBeltMenu: React.FC<ConveyorBeltMenuProps> = ({
  items,
  highlightedIds = null,
  focusDishId = null,
  onReserveDish,
  onOrderDish,
  autoPlay = true,
  eyebrow = 'Royal Dastarkhwan',
  heading = 'The Moving Handi Belt',
  compactHeading = false,
  headerAction,
}) => {
  const rawUid = useId();
  const svgUid = useMemo(() => rawUid.replace(/[^a-zA-Z0-9_-]/g, ''), [rawUid]);

  const dishes = useMemo(() => items.slice(0, 4), [items]);
  const rootRef = useRef<HTMLDivElement>(null);
  const beltStageRef = useRef<HTMLDivElement>(null);
  const stageBoxRef = useRef<HTMLDivElement>(null);
  const stageSizeRef = useRef<{ w: number; h: number }>({ w: VIEW_W, h: VIEW_H });
  const calligraphyPathRefs = useRef<Array<SVGPathElement | null>>([]);
  const slatTrackRef = useRef<SVGPathElement | null>(null);
  const plateRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const phaseRef = useRef(0.08);
  const hoveredIdRef = useRef<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const pausedRef = useRef(!autoPlay);
  const pressingRef = useRef(false);
  const inViewRef = useRef(true);
  const syncLoopRef = useRef<() => void>(() => {});

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [frontDishId, setFrontDishId] = useState<string | null>(
    () => dishes[2]?.id ?? dishes[0]?.id ?? null
  );
  const [isPaused, setIsPaused] = useState(!autoPlay);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setIsPaused(!autoPlay);
  }, [autoPlay]);

  useEffect(() => {
    hoveredIdRef.current = hoveredId;
    syncLoopRef.current();
  }, [hoveredId]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
    syncLoopRef.current();
  }, [selectedId]);

  useEffect(() => {
    pausedRef.current = isPaused;
    syncLoopRef.current();
  }, [isPaused]);

  useEffect(() => {
    if (focusDishId) {
      setSelectedId(focusDishId);
    }
  }, [focusDishId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const hasDishes = dishes.length > 0;

  const renderFrame = useCallback(
    (phase: number, updateFront = true) => {
      const slatPath = slatTrackRef.current;
      if (slatPath) {
        slatPath.style.strokeDashoffset = `${computeBeltDashOffset(phase, TRACK_PERIMETER).toFixed(2)}`;
      }

      const stageBox = stageBoxRef.current;
      if (stageBox && stageBox.clientWidth > 0 && stageBox.clientHeight > 0) {
        stageSizeRef.current.w = stageBox.clientWidth;
        stageSizeRef.current.h = stageBox.clientHeight;
      }
      const { w: stageW, h: stageH } = stageSizeRef.current;

      let bestFrontId: string | null = null;
      let bestScore = -Infinity;

      for (let i = 0; i < dishes.length; i++) {
        const dish = dishes[i];
        const wrapper = plateRefs.current[dish.id];
        const pose = computePlatePose(
          i,
          dishes.length,
          phase,
          STRAIGHT_LEN,
          TRACK_RADIUS,
          VIEW_W,
          VIEW_H
        );

        if (wrapper) {
          const xPx = (pose.xPercent / 100) * stageW;
          const yPx = (pose.yPercent / 100) * stageH;
          wrapper.dataset.front = pose.isFront ? 'true' : 'false';
          wrapper.style.zIndex = String(
            hoveredIdRef.current === dish.id || selectedIdRef.current === dish.id
              ? 60
              : pose.zIndex
          );
          wrapper.style.transform = `translate3d(${xPx.toFixed(2)}px, ${yPx.toFixed(2)}px, 0) translate3d(-50%, -50%, 0) scale(${pose.scale.toFixed(4)})`;
        }

        const centerDist = Math.abs(pose.xPercent - 50);
        const frontScore = pose.yPercent - centerDist * 0.45;
        if (frontScore > bestScore) {
          bestScore = frontScore;
          bestFrontId = dish.id;
        }
      }

      if (updateFront && bestFrontId) {
        setFrontDishId((prev) => (prev === bestFrontId ? prev : bestFrontId));
      }
    },
    [dishes]
  );

  // Track responsive stage pixel dimensions so GPU translate3d coordinates stay exact across resizes
  useEffect(() => {
    const stageBox = stageBoxRef.current;
    if (!stageBox || !hasDishes) return;

    const updateSize = () => {
      const w = stageBox.clientWidth;
      const h = stageBox.clientHeight;
      if (w > 0 && h > 0) {
        stageSizeRef.current = { w, h };
        renderFrame(phaseRef.current, false);
      }
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => updateSize());
      ro.observe(stageBox);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', updateSize, { passive: true });
    return () => window.removeEventListener('resize', updateSize);
  }, [hasDishes, renderFrame]);

  // Smooth cinematic entrance & golden calligraphy trace when scrolled into view (never hides DOM at opacity:0)
  useEffect(() => {
    if (!hasDishes) return;
    const root = rootRef.current;
    const stage = beltStageRef.current;
    if (!root || !stage) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const animateIn = () => {
      gsap.fromTo(
        stage,
        { y: 18, scale: 0.97 },
        { y: 0, scale: 1, duration: 0.75, ease: 'power3.out', clearProps: 'transform' }
      );
      for (const path of calligraphyPathRefs.current) {
        if (!path || typeof path.getTotalLength !== 'function') continue;
        const len = path.getTotalLength();
        if (!Number.isFinite(len) || len <= 0) continue;
        gsap.fromTo(
          path,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: 0, duration: 1.25, ease: 'power2.inOut' }
        );
      }
    };

    const rect = root.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      animateIn();
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      animateIn();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          animateIn();
          observer.disconnect();
        }
      },
      { threshold: 0.02 }
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, [hasDishes]);

  // Continuous 60fps closed-stadium belt slats & 4-plate GPU orbit
  useEffect(() => {
    if (dishes.length === 0) return;

    let rafId = 0;
    let lastTime = performance.now();

    const computeInViewNow = () => {
      const root = rootRef.current;
      if (!root) return true;
      const rect = root.getBoundingClientRect();
      return rect.bottom >= -140 && rect.top <= window.innerHeight + 140;
    };

    inViewRef.current = computeInViewNow();
    renderFrame(phaseRef.current, true);

    if (reducedMotion) {
      return;
    }

    const shouldHoldNow = () =>
      !inViewRef.current ||
      document.hidden ||
      pausedRef.current ||
      pressingRef.current ||
      hoveredIdRef.current !== null ||
      selectedIdRef.current !== null;

    const tick = (now: number) => {
      if (shouldHoldNow()) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      phaseRef.current = wrapUnit(phaseRef.current + dt * 0.044);
      renderFrame(phaseRef.current, true);

      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (shouldHoldNow()) {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      if (rafId === 0) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    syncLoopRef.current = syncLoop;

    const root = rootRef.current;
    const observer =
      root && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inViewRef.current = entries.some((entry) => entry.isIntersecting) || computeInViewNow();
              syncLoop();
            },
            { threshold: 0, rootMargin: '140px 0px' }
          )
        : null;
    if (observer && root) {
      observer.observe(root);
    }

    const onScrollOrVis = () => {
      inViewRef.current = computeInViewNow();
      syncLoop();
    };

    window.addEventListener('scroll', onScrollOrVis, { passive: true });
    document.addEventListener('visibilitychange', onScrollOrVis);
    syncLoop();

    return () => {
      syncLoopRef.current = () => {};
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      observer?.disconnect();
      window.removeEventListener('scroll', onScrollOrVis);
      document.removeEventListener('visibilitychange', onScrollOrVis);
    };
  }, [dishes, reducedMotion, renderFrame]);

  const selectedIndex = useMemo(
    () => (selectedId ? dishes.findIndex((d) => d.id === selectedId) : -1),
    [dishes, selectedId]
  );
  const selectedDish = selectedIndex >= 0 ? dishes[selectedIndex] : null;
  const activeCalloutId = hoveredId ?? selectedId ?? frontDishId;

  const stepSelectedDish = (dir: -1 | 1) => {
    if (dishes.length === 0) return;
    const baseIdx = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIdx = (baseIdx + dir + dishes.length) % dishes.length;
    setHoveredId(null);
    setSelectedId(dishes[nextIdx].id);
  };

  const rotateToDish = (dishId: string) => {
    pressingRef.current = false;
    setHoveredId(null);
    setSelectedId((prev) => (prev === dishId ? null : dishId));
    syncLoopRef.current();
  };

  const closeDetailCard = () => {
    pressingRef.current = false;
    setHoveredId(null);
    setSelectedId(null);
    syncLoopRef.current();
  };

  if (dishes.length === 0) {
    return null;
  }

  const outerBezelId = `${svgUid}-beltOuterBezel`;
  const blackBeltSurfaceId = `${svgUid}-blackBeltSurface`;
  const brassRimId = `${svgUid}-brassRim`;
  const centerIslandId = `${svgUid}-centerIslandSurface`;
  const frontSpotlightId = `${svgUid}-frontSpotlightGlow`;
  const beltTrackClipId = `${svgUid}-beltTrackClip`;

  return (
    <div ref={rootRef} data-testid="conveyor-belt-menu" className="w-full space-y-8">
      {/* Calligraphic Cinematic Header & Belt Controls */}
      <div
        className={`flex flex-col sm:flex-row sm:items-end justify-between gap-3 ${
          compactHeading ? 'mb-0' : ''
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="text-[11px] tracking-[0.26em] uppercase text-[#641D26] font-semibold">
              {eyebrow}
            </span>
            {/* Animated Golden Calligraphic Flourish */}
            <svg
              width="72"
              height="14"
              viewBox="0 0 72 14"
              fill="none"
              aria-hidden="true"
              className="text-[#B39455]"
            >
              <path
                ref={(el) => {
                  calligraphyPathRefs.current[0] = el;
                }}
                d="M2 7C16 7 22 2 34 7C46 12 54 7 70 7"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <circle cx="34" cy="7" r="2" fill="#641D26" />
            </svg>
          </div>
          {!compactHeading && (
            <h2 className="font-serif text-3xl md:text-5xl font-semibold text-[#291B17] leading-[1.06]">
              {heading}
            </h2>
          )}
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          {headerAction}
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Resume belt rotation' : 'Pause belt rotation'}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#291B17]/20 bg-[#F6EEDC] text-xs font-semibold tracking-[0.14em] uppercase text-[#291B17] hover:border-[#641D26] hover:text-[#641D26] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{isPaused ? 'Resume Belt' : 'Pause Belt'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Black Conveyor Belt Stage */}
      <div
        ref={beltStageRef}
        className="relative isolate w-full max-w-[1080px] mx-auto pt-8 pb-3 select-none"
      >
        <div ref={stageBoxRef} className="relative w-full aspect-[1000/480]">
          {/* Soft Ambient Stage Shadow & Warm Tandoor Rim Lighting (pure gradient, zero blur pass) */}
          <div
            aria-hidden="true"
            className="absolute inset-x-[4%] top-[8%] bottom-[2%] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 68% 58% at 50% 60%, rgba(41, 27, 23, 0.24) 0%, rgba(179, 148, 85, 0.14) 44%, transparent 78%)',
            }}
          />

          {/* Black Stadium Conveyor Belt SVG */}
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={outerBezelId} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#383432" />
                <stop offset="48%" stopColor="#171514" />
                <stop offset="100%" stopColor="#080707" />
              </linearGradient>
              <linearGradient id={blackBeltSurfaceId} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1D1B1A" />
                <stop offset="50%" stopColor="#111010" />
                <stop offset="100%" stopColor="#090808" />
              </linearGradient>
              <linearGradient id={brassRimId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#D7B874" />
                <stop offset="50%" stopColor="#9D7D43" />
                <stop offset="100%" stopColor="#E6C987" />
              </linearGradient>
              <linearGradient id={centerIslandId} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFDF8" />
                <stop offset="55%" stopColor="#F6EEDC" />
                <stop offset="100%" stopColor="#E8DAB9" />
              </linearGradient>
              <radialGradient id={frontSpotlightId} cx="50%" cy="76%" r="48%">
                <stop offset="0%" stopColor="rgba(224, 159, 62, 0.18)" />
                <stop offset="65%" stopColor="rgba(179, 148, 85, 0.05)" />
                <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
              </radialGradient>
              <clipPath id={beltTrackClipId}>
                <rect x="92" y="52" width="816" height="376" rx="188" ry="188" />
              </clipPath>
            </defs>

            {/* Elevated 3D Belt Plinth Drop Depth */}
            <rect
              x="92"
              y="62"
              width="816"
              height="378"
              rx="189"
              ry="189"
              fill="#050404"
              opacity="0.72"
            />

            {/* Outer Brushed Steel & Brass Bezel */}
            <rect
              x="86"
              y="46"
              width="828"
              height="388"
              rx="194"
              ry="194"
              fill={`url(#${outerBezelId})`}
              stroke={`url(#${brassRimId})`}
              strokeWidth="2.5"
            />

            {/* Matte Obsidian Black Belt Surface */}
            <rect
              x="96"
              y="56"
              width="808"
              height="368"
              rx="184"
              ry="184"
              fill={`url(#${blackBeltSurfaceId})`}
              stroke="#332F2D"
              strokeWidth="1.5"
            />

            {/* Moving Belt Slat Grooves (single GPU-friendly closed stadium dashed track) */}
            <g clipPath={`url(#${beltTrackClipId})`}>
              <g transform="translate(0, 14.4) scale(1, 0.94)">
                <path
                  ref={slatTrackRef}
                  d="M 290 119 L 710 119 A 121 121 0 0 1 710 361 L 290 361 A 121 121 0 0 1 290 119 Z"
                  fill="none"
                  stroke="rgba(255, 248, 233, 0.12)"
                  strokeWidth="130"
                  strokeDasharray={SLAT_DASH_ARRAY}
                  strokeLinecap="butt"
                />
              </g>
              {/* Subtle warm front spotlight wash across the obsidian track */}
              <rect
                x="96"
                y="56"
                width="808"
                height="368"
                rx="184"
                ry="184"
                fill={`url(#${frontSpotlightId})`}
              />
            </g>

            {/* Inner Track Brass Track Guide */}
            <rect
              x="234"
              y="182"
              width="532"
              height="116"
              rx="58"
              ry="58"
              fill="#0B0A0A"
              stroke="rgba(179, 148, 85, 0.55)"
              strokeWidth="1.5"
            />

            {/* Sculpted Central Island (Warm Ivory & Engraved Gold Calligraphy) */}
            <rect
              x="244"
              y="191"
              width="512"
              height="98"
              rx="49"
              ry="49"
              fill={`url(#${centerIslandId})`}
              stroke="#B39455"
              strokeWidth="1.6"
            />
            <rect
              x="251"
              y="198"
              width="498"
              height="84"
              rx="42"
              ry="42"
              fill="none"
              stroke="rgba(100, 29, 38, 0.22)"
              strokeWidth="1"
            />

            {/* Symmetrical Mughal Calligraphic Filigree inside Central Island */}
            <path
              ref={(el) => {
                calligraphyPathRefs.current[1] = el;
              }}
              d="M 284 240 C 304 218, 326 218, 344 240 C 326 262, 304 262, 284 240 Z"
              fill="none"
              stroke="#B39455"
              strokeWidth="1.3"
              opacity="0.85"
            />
            <path
              ref={(el) => {
                calligraphyPathRefs.current[2] = el;
              }}
              d="M 716 240 C 696 218, 674 218, 656 240 C 674 262, 696 262, 716 240 Z"
              fill="none"
              stroke="#B39455"
              strokeWidth="1.3"
              opacity="0.85"
            />
            <circle cx="314" cy="240" r="3" fill="#641D26" opacity="0.8" />
            <circle cx="686" cy="240" r="3" fill="#641D26" opacity="0.8" />
          </svg>

          {/* Central Island Calligraphic Typography Overlay */}
          <div className="pointer-events-none absolute inset-x-[27%] top-[41%] bottom-[41%] flex flex-col items-center justify-center text-center px-2">
            <span
              className="text-[10px] sm:text-base md:text-lg text-[#641D26] font-bold leading-none select-none"
              style={{ fontFamily: "'Noto Nastaliq Urdu', serif" }}
              lang="ur"
              dir="rtl"
            >
              علاءالدین ہوٹل
            </span>
            <span className="mt-0.5 sm:mt-1.5 font-serif text-[7.5px] sm:text-xs md:text-sm tracking-[0.2em] uppercase font-semibold text-[#291B17]">
              Alauddin Hotel
            </span>
          </div>

          {/* 4 Orbiting Mughlai Circular Dish Plates (pure GPU translate3d) */}
          {dishes.map((dish, idx) => {
            const theme = getDishRingTheme(dish.name);
            const isHighlighted = !highlightedIds || highlightedIds.has(dish.id);
            const isSelected = selectedId === dish.id;
            const isHovered = hoveredId === dish.id;
            const showFloatingTag = activeCalloutId === dish.id && isHighlighted;
            const isKormaCrop = dish.image_url?.includes('image_10b450ca');
            const imgFailed = failedImages[dish.id];

            return (
              <div
                key={dish.id}
                ref={(el) => {
                  plateRefs.current[dish.id] = el;
                }}
                data-testid={`belt-plate-${dish.id}`}
                data-front="false"
                className="group/plate absolute left-0 top-0 will-change-transform"
                style={{
                  width: 'clamp(58px, 14.2vw, 152px)',
                  height: 'clamp(58px, 14.2vw, 152px)',
                }}
              >
                {/* Floating Hover / Active Dish Callout */}
                <div
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 transition-[opacity,transform] duration-200 group-data-[front=false]/plate:-top-9 sm:group-data-[front=false]/plate:-top-11 group-data-[front=true]/plate:-bottom-9 sm:group-data-[front=true]/plate:-bottom-11 ${
                    showFloatingTag
                      ? 'opacity-100 translate-y-0 scale-100'
                      : 'opacity-0 translate-y-1.5 scale-95'
                  }`}
                >
                  <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 bg-[#FFF8E9] border border-[#291B17]/15 shadow-md whitespace-nowrap max-w-[175px] sm:max-w-none">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: theme.dot }}
                      aria-hidden="true"
                    />
                    <span className="text-[10.5px] sm:text-xs font-semibold text-[#291B17] truncate">
                      {dish.name}
                    </span>
                    <span className="text-[10.5px] sm:text-xs font-mono font-semibold text-[#641D26] tabular-nums shrink-0">
                      ₹{dish.price.toFixed(0)}
                    </span>
                  </div>
                </div>

                {/* Subtle Warm Steam Accent on Front / Active Dish */}
                {!reducedMotion && isHighlighted && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -top-3.5 inset-x-4 h-6 flex justify-center gap-2 transition-opacity duration-300 ${
                      isHovered || isSelected || frontDishId === dish.id
                        ? 'opacity-65'
                        : 'opacity-20'
                    }`}
                  >
                    <span className="w-1 h-4 rounded-full bg-gradient-to-t from-white/50 to-transparent" />
                    <span className="w-1 h-5 rounded-full bg-gradient-to-t from-amber-100/60 to-transparent" />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => rotateToDish(dish.id)}
                  onPointerDown={() => {
                    pressingRef.current = true;
                    syncLoopRef.current();
                  }}
                  onPointerUp={() => {
                    pressingRef.current = false;
                    syncLoopRef.current();
                  }}
                  onPointerCancel={() => {
                    pressingRef.current = false;
                    syncLoopRef.current();
                  }}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') {
                      setHoveredId(dish.id);
                    }
                  }}
                  onPointerLeave={(e) => {
                    pressingRef.current = false;
                    if (e.pointerType === 'mouse') {
                      setHoveredId((prev) => (prev === dish.id ? null : prev));
                    } else {
                      syncLoopRef.current();
                    }
                  }}
                  onFocus={() => setHoveredId(dish.id)}
                  onBlur={() => {
                    pressingRef.current = false;
                    setHoveredId((prev) => (prev === dish.id ? null : prev));
                  }}
                  aria-label={`Inspect ${dish.name}, ₹${dish.price.toFixed(0)}`}
                  aria-pressed={isSelected}
                  className={`group relative w-full h-full rounded-full p-[5px] sm:p-[7px] transition-[box-shadow,opacity,transform] duration-200 cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B39455] ${
                    !isHighlighted ? 'opacity-35 grayscale-[45%]' : 'opacity-100'
                  } ${isSelected || isHovered ? 'scale-[1.07]' : 'hover:scale-[1.05]'}`}
                  style={{
                    background: '#171514',
                    boxShadow:
                      isSelected || isHovered
                        ? `0 16px 28px rgba(0, 0, 0, 0.58), 0 0 0 2.5px ${theme.ring}, 0 0 22px ${theme.glow}`
                        : `0 12px 22px rgba(0, 0, 0, 0.52), 0 0 0 2px ${theme.ring}`,
                  }}
                >
                  {/* Porcelain / Cream Inner Dish Plate Rim */}
                  <span className="block w-full h-full rounded-full p-[3px] sm:p-[4px] bg-gradient-to-br from-[#FFFDF7] via-[#EFE3C6] to-[#D9C79E] shadow-inner overflow-hidden">
                    {!imgFailed && dish.image_url ? (
                      <img
                        src={dish.image_url}
                        alt={dish.name}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [dish.id]: true }))
                        }
                        className={`w-full h-full rounded-full object-cover ${
                          isKormaCrop ? 'object-[50%_58%]' : 'object-center'
                        } transition-transform duration-300 group-hover:scale-105`}
                      />
                    ) : (
                      <span className="w-full h-full rounded-full bg-[#F6EEDC] flex items-center justify-center text-[11px] font-serif text-[#291B17] p-2 text-center">
                        {dish.name}
                      </span>
                    )}
                  </span>

                  {/* Subtle Dish Index Pin */}
                  <span
                    className="hidden sm:inline-flex items-center justify-center absolute -top-1 right-0 px-2 py-0.5 bg-[#121010] border text-[9px] font-mono tracking-[0.14em] text-[#FFF8E9] tabular-nums"
                    style={{ borderColor: theme.ring }}
                  >
                    0{idx + 1}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Bottom Quiet Instruction + Quick Plate Selector */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#291B17]/10 pt-4">
          <p className="text-xs text-[#291B17]/70">
            Tap or click any plate on the black belt to inspect its ingredients, story, and pricing.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {dishes.map((dish, idx) => {
              const theme = getDishRingTheme(dish.name);
              const active = selectedId === dish.id;
              return (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => rotateToDish(dish.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-[#291B17] text-[#FFF8E9] border-[#291B17]'
                      : 'bg-[#F6EEDC]/70 text-[#291B17]/80 border-[#291B17]/12 hover:border-[#641D26] hover:text-[#291B17]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: theme.dot }}
                    aria-hidden="true"
                  />
                  <span>
                    0{idx + 1}. {dish.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Expanded Dish Showcase Card */}
      {selectedDish && (
        <div
          data-testid="belt-detail-card"
          className="max-w-[1040px] mx-auto bg-[#FFFDF8] border border-[#291B17]/15 shadow-sm p-6 sm:p-8 md:p-10"
        >
          <motion.div
            key={selectedDish.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-2.5 text-xs font-mono tracking-[0.18em] text-[#291B17]/70 tabular-nums">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: getDishRingTheme(selectedDish.name).dot }}
                  aria-hidden="true"
                />
                <span>
                  {String(selectedIndex + 1).padStart(2, '0')} /{' '}
                  {String(dishes.length).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="uppercase tracking-[0.14em] text-[#641D26] font-sans font-semibold">
                  {getDishRingTheme(selectedDish.name).label}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepSelectedDish(-1)}
                  aria-label="Previous dish on belt"
                  className="w-9 h-9 inline-flex items-center justify-center border border-[#291B17]/15 text-[#291B17] hover:border-[#641D26] hover:text-[#641D26] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => stepSelectedDish(1)}
                  aria-label="Next dish on belt"
                  className="w-9 h-9 inline-flex items-center justify-center border border-[#291B17]/15 text-[#291B17] hover:border-[#641D26] hover:text-[#641D26] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={closeDetailCard}
                  aria-label="Close dish detail card"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#291B17]/70 hover:text-[#641D26] transition-colors cursor-pointer"
                >
                  <span>Close</span>
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 items-center">
              {/* Left: Circular Dish Plate + Radial Halo */}
              <div className="md:col-span-5 flex items-center justify-center py-2">
                <div
                  className="relative w-52 h-52 sm:w-60 sm:h-60 rounded-full p-2.5 flex items-center justify-center"
                  style={{
                    background: '#171514',
                    boxShadow: `0 22px 44px rgba(41, 27, 23, 0.22), 0 0 0 3px ${
                      getDishRingTheme(selectedDish.name).ring
                    }, 0 0 38px ${getDishRingTheme(selectedDish.name).glow}`,
                  }}
                >
                  <div className="w-full h-full rounded-full p-1.5 bg-gradient-to-br from-[#FFFDF7] via-[#EFE3C6] to-[#D9C79E] overflow-hidden">
                    {!failedImages[selectedDish.id] && selectedDish.image_url ? (
                      <img
                        src={selectedDish.image_url}
                        alt={selectedDish.name}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className={`w-full h-full rounded-full object-cover ${
                          selectedDish.image_url.includes('image_10b450ca')
                            ? 'object-[50%_58%]'
                            : 'object-center'
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-[#F6EEDC] flex items-center justify-center font-serif text-xl text-[#291B17] p-4 text-center">
                        {selectedDish.name}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Editorial Details & Reservation CTA */}
              <div className="md:col-span-7 space-y-5">
                <div className="space-y-3">
                  <h3 className="font-serif text-3xl sm:text-5xl font-semibold text-[#291B17] leading-tight">
                    {selectedDish.name}
                  </h3>
                  <p className="text-sm sm:text-base leading-relaxed text-[#291B17]/80 max-w-xl">
                    {selectedDish.description}
                  </p>
                </div>

                {/* Clean unboxed metadata separator line */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#291B17]/70 border-y border-[#291B17]/10 py-3">
                  <span className="font-semibold text-[#641D26]">
                    {selectedDish.is_non_veg ? 'Non-Veg' : 'Vegetarian'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedDish.category_name || 'Royal Kitchen'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedDish.is_featured ? 'Chef Signature' : 'Daily Selection'}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {selectedDish.is_available ? 'Available Today' : 'Currently Unavailable'}
                  </span>
                </div>

                <div className="pt-1 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs uppercase tracking-[0.16em] text-[#291B17]/55">
                      Serving Price
                    </span>
                    <span className="text-3xl font-semibold text-[#641D26] tabular-nums">
                      ₹{selectedDish.price.toFixed(0)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {onOrderDish && selectedDish.is_available && (
                      <button
                        type="button"
                        onClick={() => onOrderDish(selectedDish)}
                        className="px-6 py-3 bg-[#641D26] text-[#FFF8E9] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#141212] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Order Dish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onReserveDish(selectedDish)}
                      className="px-6 py-3 bg-[#141212] text-[#FFF8E9] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#641D26] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      + Reserve for This Dish
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

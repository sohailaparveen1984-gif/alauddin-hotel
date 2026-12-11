import React, { useEffect, useRef, useState } from 'react';
import {
  AUTO_BALLET_CYCLE_MS,
  BIRYANI_INGREDIENTS,
  computeCurvedTrajectory,
  computeMasterpieceReveal,
  computeProBalletState,
  getBalletPhase,
  getIngredientProgress,
  lerp,
  type BalletIngredientSpec,
} from '../utils/balletMath';

interface BiryaniBalletProps {
  onReserveClick: () => void;
  isActive?: boolean;
}

const GheeMasalaCluster: React.FC = () => (
  <svg
    viewBox="0 0 180 140"
    className="w-full h-auto overflow-visible"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="gheeDropGrad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FFF5CC" />
        <stop offset="45%" stopColor="#E6B23C" />
        <stop offset="100%" stopColor="#A97416" />
      </radialGradient>
      <radialGradient id="masalaDustGrad" cx="45%" cy="40%" r="60%">
        <stop offset="0%" stopColor="#C84B28" />
        <stop offset="65%" stopColor="#8E2D18" />
        <stop offset="100%" stopColor="#5D1A0E" />
      </radialGradient>
    </defs>
    {/* Hand-pounded Biryani Masala Mound */}
    <path
      d="M36 96 Q58 58 84 62 Q108 66 124 98 Q112 114 78 114 Q45 112 36 96 Z"
      fill="url(#masalaDustGrad)"
    />
    <circle cx="48" cy="105" r="3" fill="#B34122" opacity="0.8" />
    <circle cx="116" cy="106" r="2.5" fill="#9E3317" opacity="0.85" />
    <circle cx="95" cy="116" r="2" fill="#C4592B" opacity="0.7" />
    <circle cx="72" cy="73" r="2.2" fill="#E39E46" opacity="0.85" />
    <circle cx="87" cy="84" r="1.8" fill="#D4742E" opacity="0.8" />
    {/* Golden Clarified Ghee Droplets */}
    <path
      d="M138 28 C147 42 152 51 152 59 C152 67 146 73 138 73 C130 73 124 67 124 59 C124 51 129 42 138 28 Z"
      fill="url(#gheeDropGrad)"
    />
    <ellipse cx="133" cy="54" rx="3.2" ry="6" fill="#FFFBE6" opacity="0.7" transform="rotate(-12 133 54)" />
    <path
      d="M156 78 C162 87 166 93 166 98 C166 104 161 108 156 108 C150 108 146 104 146 98 C146 93 150 87 156 78 Z"
      fill="url(#gheeDropGrad)"
    />
    <circle cx="153" cy="94" r="2.2" fill="#FFFBE6" opacity="0.7" />
    <circle cx="118" cy="40" r="6" fill="url(#gheeDropGrad)" />
    <circle cx="116" cy="38" r="1.8" fill="#FFFBE6" opacity="0.8" />
  </svg>
);

export const BiryaniBallet: React.FC<BiryaniBalletProps> = ({
  onReserveClick,
  isActive = true,
}) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const floatRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const plateRef = useRef<HTMLDivElement>(null);
  const plateHaloRef = useRef<HTMLDivElement>(null);
  const scene3TextRef = useRef<HTMLDivElement>(null);
  const scene1IntroRef = useRef<HTMLDivElement>(null);

  const elapsedRef = useRef(0);
  const ctaHoverRef = useRef(false);
  const inViewRef = useRef(true);

  const [phase, setPhase] = useState<'ballet' | 'assembly' | 'masterpiece'>('ballet');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [reducedScene, setReducedScene] = useState<'ballet' | 'assembly' | 'masterpiece'>('ballet');

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const stage = stageRef.current;
    if (!stage) return;

    const applyFrame = (elapsedMs: number, ambientTimeSec: number) => {
      const { progress, swirlDirection } = computeProBalletState(elapsedMs);
      const isMobile = window.innerWidth < 768;
      const nextPhase = getBalletPhase(progress);
      setPhase((prev) => (prev === nextPhase ? prev : nextPhase));

      const stageW = stage.clientWidth || (isMobile ? 390 : 1280);
      const stageH = stage.clientHeight || (isMobile ? 640 : 720);
      const unitX = stageW / 100;
      const unitY = stageH / 100;

      // Scene 1 editorial intro glides softly as the vortex begins
      if (scene1IntroRef.current) {
        const introOp = Math.max(0, 1 - progress / 0.18);
        scene1IntroRef.current.style.opacity = introOp.toFixed(3);
        scene1IntroRef.current.style.transform = `translate3d(0, ${(-progress * 34).toFixed(2)}px, 0)`;
      }

      // Animate every ingredient along a sweeping tangential Bezier curve + figure-8 breath float
      for (let i = 0; i < BIRYANI_INGREDIENTS.length; i++) {
        const spec = BIRYANI_INGREDIENTS[i];
        const el = itemRefs.current[spec.id];
        if (!el) continue;

        if (isMobile && !spec.mobileVisible) {
          el.style.opacity = '0';
          continue;
        }

        const startX = (isMobile ? spec.mobileX : spec.startX) * unitX;
        const startY = (isMobile ? spec.mobileY : spec.startY) * unitY;
        const endX = spec.endX * unitX;
        const endY = spec.endY * unitY;

        const t = getIngredientProgress(progress, spec.convergeStart, spec.convergeEnd);
        const arc = computeCurvedTrajectory(
          startX,
          startY,
          endX,
          endY,
          t,
          swirlDirection,
          0.74 + (i % 3) * 0.1
        );

        // Mid-arc 3D depth pop + graceful angular whirl into the handi
        const depthSwell = Math.sin(Math.PI * t) * 0.18;
        const curScale = lerp(spec.startScale, spec.endScale, t) + depthSwell;
        const swirlSpin = swirlDirection * Math.sin(Math.PI * t) * (24 + (i % 4) * 7);
        const curRot = lerp(spec.startRotate, spec.endRotate, t) + swirlSpin;

        const fadeOutStart = 0.62;
        const fadeOutEnd = 0.8;
        const itemOpacity =
          progress < fadeOutStart
            ? 1
            : Math.max(0, 1 - (progress - fadeOutStart) / (fadeOutEnd - fadeOutStart));

        el.style.transform = `translate3d(${arc.x.toFixed(2)}px, ${arc.y.toFixed(2)}px, 0) rotate(${curRot.toFixed(2)}deg) scale(${curScale.toFixed(3)})`;
        el.style.opacity = itemOpacity.toFixed(3);

        const floatEl = floatRefs.current[spec.id];
        if (floatEl) {
          const floatAmp = (1 - t * 0.55) * 9;
          const floatX = Math.cos(ambientTimeSec * 1.4 + i * 1.15) * (floatAmp * 0.85);
          const floatY = Math.sin(ambientTimeSec * 1.85 + i * 0.9) * floatAmp;
          floatEl.style.transform = `translate3d(${floatX.toFixed(2)}px, ${floatY.toFixed(2)}px, 0)`;
        }

        const labelEl = labelRefs.current[spec.id];
        if (labelEl) {
          const labelOpacity = Math.max(0, 1 - progress / 0.14);
          labelEl.style.opacity = labelOpacity.toFixed(3);
          labelEl.style.transform = `translate3d(${arc.x.toFixed(2)}px, ${arc.y.toFixed(2)}px, 0)`;
        }
      }

      // Living centerpiece plated dish + gentle breathing & rotating saffron radial halo
      const reveal = computeMasterpieceReveal(progress);
      const plateBreath = 1 + Math.sin(ambientTimeSec * 1.8) * 0.011 * reveal.opacity;
      if (plateRef.current) {
        plateRef.current.style.opacity = reveal.opacity.toFixed(3);
        plateRef.current.style.transform = `translate3d(0, ${((1 - reveal.opacity) * 22).toFixed(2)}px, 0) scale(${(reveal.scale * plateBreath).toFixed(4)})`;
      }
      if (plateHaloRef.current) {
        const haloRot = (ambientTimeSec * 8) % 360;
        const haloScale = 0.96 + Math.sin(ambientTimeSec * 1.5) * 0.04;
        plateHaloRef.current.style.opacity = (reveal.opacity * 0.72).toFixed(3);
        plateHaloRef.current.style.transform = `translate3d(-50%, -50%, 0) rotate(${haloRot.toFixed(1)}deg) scale(${haloScale.toFixed(3)})`;
      }
      if (scene3TextRef.current) {
        scene3TextRef.current.style.opacity = reveal.textOpacity.toFixed(3);
        scene3TextRef.current.style.transform = `translate3d(0, ${((1 - reveal.textOpacity) * 14).toFixed(2)}px, 0)`;
        scene3TextRef.current.style.pointerEvents = reveal.textOpacity > 0.5 ? 'auto' : 'none';
      }
    };

    if (!isActive) {
      elapsedRef.current = 0;
      applyFrame(0, performance.now() / 1000);
      return;
    }

    applyFrame(elapsedRef.current, performance.now() / 1000);

    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dtMs = Math.min(50, Math.max(0, now - lastNow));
      lastNow = now;

      if (inViewRef.current && !ctaHoverRef.current && !document.hidden) {
        elapsedRef.current = (elapsedRef.current + dtMs) % AUTO_BALLET_CYCLE_MS;
      }

      // Keep subtle living breath on plate & ambient ingredients continuously at 60fps
      if (inViewRef.current && !document.hidden) {
        applyFrame(elapsedRef.current, now / 1000);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [reducedMotion, isActive]);

  // Accessible reduced-motion fallback with explicit 3-stage switcher
  if (reducedMotion) {
    return (
      <section
        aria-label="Chicken Dum Biryani Ingredient Ballet"
        className="relative bg-[#FAF0DA] min-h-[82vh] py-14 px-5 flex flex-col items-center justify-center overflow-hidden"
      >
        <div className="text-center mb-6">
          <p className="text-[11px] tracking-[0.28em] uppercase text-[#291B17]/75">
            The Ingredient Ballet
          </p>
          <div className="mt-4 inline-flex border border-[#291B17]/20 bg-[#FFF8E9] p-1">
            {(
              [
                { id: 'ballet', label: '01. Ingredients' },
                { id: 'assembly', label: '02. Dum Craft' },
                { id: 'masterpiece', label: '03. Masterpiece' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReducedScene(tab.id)}
                className={`px-4 py-2 text-xs tracking-[0.14em] uppercase transition-colors cursor-pointer ${
                  reducedScene === tab.id
                    ? 'bg-[#641D26] text-[#FFF8E9]'
                    : 'text-[#291B17]/75 hover:text-[#291B17]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {reducedScene !== 'masterpiece' ? (
          <div className="max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-6 items-center py-8">
            {BIRYANI_INGREDIENTS.slice(0, 8).map((item) => (
              <div key={item.id} className="flex flex-col items-center text-center gap-2">
                {item.src ? (
                  <img
                    src={item.src}
                    alt={item.label}
                    decoding="async"
                    className="w-24 h-24 object-contain drop-shadow-md"
                  />
                ) : (
                  <div className="w-24 h-24 flex items-center justify-center">
                    <GheeMasalaCluster />
                  </div>
                )}
                <span className="font-serif italic text-base text-[#291B17]">{item.label}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="font-serif text-4xl md:text-6xl font-semibold tracking-tight text-[#291B17] mb-4">
              YOUR TABLE IS WAITING.
            </h2>
            <img
              src="/src/assets/images/biryani_masterpiece_plate_1796490792797.webp"
              alt="Royal Chicken Dum Biryani plated on stoneware"
              decoding="async"
              className="w-full max-w-lg mx-auto"
              style={{
                maskImage: 'radial-gradient(ellipse 72% 68% at 50% 50%, #000 72%, transparent 100%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 72% 68% at 50% 50%, #000 72%, transparent 100%)',
              }}
            />
            <p className="font-serif italic text-xl text-[#291B17]/80 mt-2 mb-6">
              Experience the Royal Taste of Mughlai Cuisine.
            </p>
            <button
              type="button"
              onClick={onReserveClick}
              className="px-8 py-3 border border-[#291B17] text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#641D26] hover:text-[#FFF8E9] hover:border-[#641D26] transition-colors cursor-pointer"
            >
              Reserve a Table
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      data-testid="biryani-ballet-section"
      data-phase={phase}
      aria-label="Chicken Dum Biryani Ingredient Ballet"
      className="relative w-full h-[calc(100vh-4rem)] md:h-[calc(100vh-5rem)] min-h-[580px] max-h-[880px] bg-[#FAF0DA] overflow-hidden"
    >
      <div
        className="relative w-full h-full overflow-hidden select-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 52%, #FFF9EB 0%, #FAF0DA 62%, #F6EEDC 100%)',
        }}
      >
        {/* Top Centered Ballet Chapter Indicator */}
        <div className="absolute top-4 md:top-6 inset-x-0 z-30 flex flex-col items-center pointer-events-none px-4 text-center">
          <p className="text-[11px] md:text-xs tracking-[0.32em] uppercase text-[#291B17]/80 font-medium">
            The Ingredient Ballet
          </p>
          <p className="md:hidden font-serif italic text-base text-[#291B17]/75 mt-1">
            Royal Chicken Dum Biryani
          </p>
          <div
            className={`mt-1 transition-opacity duration-300 ${
              phase === 'ballet' ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <p className="font-mono text-[11px] tracking-[0.22em] text-[#641D26]">
              {phase === 'assembly' ? '02' : '03'}
            </p>
            <p className="text-[10px] tracking-[0.26em] uppercase text-[#291B17]/70 mt-0.5">
              {phase === 'assembly' ? 'The Dum Assembly' : 'The Masterpiece'}
            </p>
          </div>
        </div>

        {/* Scene 1 Editorial Intro (top-left, clear of all ingredient callouts) */}
        <div
          ref={scene1IntroRef}
          className="hidden lg:block absolute top-8 left-8 xl:left-12 z-20 max-w-[240px] pointer-events-none"
        >
          <p className="text-[10px] tracking-[0.26em] uppercase text-[#641D26] font-semibold mb-1.5">
            Feel The Taste · Alauddin Hotel
          </p>
          <h2 className="font-serif text-[28px] xl:text-[32px] font-semibold leading-[1.06] text-[#291B17]">
            Every Bite Tells a Story.
          </h2>
          <p className="mt-2.5 text-xs leading-relaxed text-[#291B17]/75">
            A symphony of saffron, ember &amp; slow-cooked Royal Chicken Dum Biryani.
          </p>
          <p className="mt-3 text-[11px] text-[#291B17]/50">
            Scroll up at top to revisit intro
          </p>
        </div>

        {/* Main Centered Ballet & Assembly Stage */}
        <div
          ref={stageRef}
          className="relative w-full h-full max-w-[1320px] mx-auto flex items-center justify-center"
        >
          {/* Individual Ingredient Cutouts */}
          {BIRYANI_INGREDIENTS.map((spec: BalletIngredientSpec) => (
            <React.Fragment key={spec.id}>
              <div
                ref={(el) => {
                  itemRefs.current[spec.id] = el;
                }}
                data-ingredient={spec.id}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none will-change-transform"
                style={{
                  zIndex: spec.zIndex,
                  width: `clamp(${spec.mobileWidthPx}px, 13.5vw, ${spec.widthPx}px)`,
                }}
              >
                <div
                  ref={(el) => {
                    floatRefs.current[spec.id] = el;
                  }}
                  data-ballet-float
                  className="w-full will-change-transform"
                >
                  {spec.src ? (
                    <img
                      src={spec.src}
                      alt={spec.label}
                      draggable={false}
                      decoding="async"
                      fetchPriority="high"
                      className="w-full h-auto object-contain"
                      style={{
                        filter: 'drop-shadow(0 18px 22px rgba(41, 27, 23, 0.16))',
                      }}
                    />
                  ) : (
                    <div
                      className="w-full"
                      style={{
                        filter: 'drop-shadow(0 16px 20px rgba(41, 27, 23, 0.14))',
                      }}
                    >
                      <GheeMasalaCluster />
                    </div>
                  )}
                </div>
              </div>

              {/* Editorial Leader Line & Italic Serif Label (Scene 1) */}
              <div
                ref={(el) => {
                  labelRefs.current[spec.id] = el;
                }}
                className="hidden md:block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30 will-change-transform"
              >
                <div
                  className="relative"
                  style={{
                    transform: `translate(${spec.labelOffsetX}px, ${spec.labelOffsetY}px)`,
                  }}
                >
                  <div
                    className={`flex items-center gap-2 ${
                      spec.labelAlign === 'left' ? 'flex-row-reverse text-right' : 'flex-row text-left'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#291B17] shrink-0" />
                    <span className="w-12 lg:w-16 h-px bg-[#291B17]/70 shrink-0" />
                    <div className="whitespace-nowrap">
                      <span className="font-serif italic text-[17px] lg:text-[20px] leading-none text-[#291B17] block">
                        {spec.label}
                      </span>
                      <span className="text-[10px] tracking-[0.14em] uppercase text-[#291B17]/55 block mt-0.5">
                        {spec.sublabel}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </React.Fragment>
          ))}

          {/* Living Saffron & Filigree Aura Ring behind Masterpiece Plate */}
          <div
            ref={plateHaloRef}
            aria-hidden="true"
            className="absolute left-1/2 top-[55%] z-10 w-[82vw] max-w-[540px] md:max-w-[590px] aspect-square pointer-events-none opacity-0 will-change-transform"
          >
            <svg viewBox="0 0 400 400" className="w-full h-full">
              <defs>
                <radialGradient id="saffronPlateGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(224, 159, 62, 0.22)" />
                  <stop offset="55%" stopColor="rgba(179, 148, 85, 0.08)" />
                  <stop offset="100%" stopColor="rgba(250, 240, 218, 0)" />
                </radialGradient>
              </defs>
              <circle cx="200" cy="200" r="192" fill="url(#saffronPlateGlow)" />
              <circle
                cx="200"
                cy="200"
                r="164"
                fill="none"
                stroke="#B39455"
                strokeWidth="0.9"
                strokeDasharray="6 10"
                opacity="0.45"
              />
              <circle
                cx="200"
                cy="200"
                r="176"
                fill="none"
                stroke="#641D26"
                strokeWidth="0.6"
                strokeDasharray="2 14"
                opacity="0.3"
              />
            </svg>
          </div>

          {/* Scene 3 Final Masterpiece Plate (converges seamlessly into place) */}
          <div
            ref={plateRef}
            data-testid="masterpiece-plate"
            className="absolute left-1/2 top-[55%] -translate-x-1/2 -translate-y-1/2 z-20 w-[86vw] max-w-[580px] md:max-w-[630px] pointer-events-none opacity-0 will-change-transform"
          >
            <img
              src="/src/assets/images/biryani_masterpiece_plate_1796490792797.webp"
              alt="Authentic Royal Chicken Dum Biryani plated on ivory stoneware"
              decoding="async"
              fetchPriority="high"
              className="w-full h-auto block"
              style={{
                maskImage:
                  'radial-gradient(ellipse 56% 54% at 50% 51%, #000 56%, rgba(0,0,0,0.45) 75%, transparent 93%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 56% 54% at 50% 51%, #000 56%, rgba(0,0,0,0.45) 75%, transparent 93%)',
              }}
            />
          </div>

          {/* Scene 3 Masterpiece Headline & CTA */}
          <div
            ref={scene3TextRef}
            data-testid="masterpiece-cta-overlay"
            className="absolute inset-x-0 top-0 bottom-0 z-30 flex flex-col items-center justify-between pt-20 md:pt-24 pb-7 md:pb-10 px-5 text-center opacity-0 pointer-events-none"
          >
            <h1 className="font-serif text-[clamp(2rem,4.9vw,4.15rem)] font-semibold tracking-[0.02em] leading-[1.02] text-[#291B17] uppercase max-w-4xl">
              YOUR TABLE IS WAITING.
            </h1>

            <div className="flex flex-col items-center gap-3.5">
              <p className="font-serif italic text-lg md:text-2xl text-[#291B17]/85">
                Experience the Royal Taste of Mughlai Cuisine.
              </p>
              <button
                type="button"
                onClick={onReserveClick}
                onMouseEnter={() => {
                  ctaHoverRef.current = true;
                }}
                onMouseLeave={() => {
                  ctaHoverRef.current = false;
                }}
                onFocus={() => {
                  ctaHoverRef.current = true;
                }}
                onBlur={() => {
                  ctaHoverRef.current = false;
                }}
                className="px-8 py-3.5 border border-[#291B17] bg-[#FFF8E9]/90 text-[#291B17] text-xs font-semibold tracking-[0.22em] uppercase hover:bg-[#641D26] hover:text-[#FFF8E9] hover:border-[#641D26] transition-colors cursor-pointer"
              >
                Reserve a Table
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

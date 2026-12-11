import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ParticleTitle } from './ui/particle-title';
import { WELCOME_SEQUENCE, type WelcomeBeat } from '../utils/introSequence';

export type IntroEntryMode = 'auto' | 'reverse';

interface FeelTheTasteIntroProps {
  initialMode?: IntroEntryMode;
  onComplete: () => void;
}

function getBeatFontClass(beat: WelcomeBeat): string {
  switch (beat.id) {
    case 'ja':
      return '[font-family:"Noto_Sans_JP","Plus_Jakarta_Sans",sans-serif]';
    case 'ur':
      return '[font-family:"Noto_Nastaliq_Urdu",serif] leading-[1.85] py-2';
    case 'zh':
      return '[font-family:"Noto_Sans_SC","Plus_Jakarta_Sans",sans-serif]';
    case 'hi':
      return '[font-family:"Noto_Sans_Devanagari","Plus_Jakarta_Sans",sans-serif] leading-[1.35]';
    case 'ru':
      return '[font-family:"Cormorant_Garamond","Plus_Jakarta_Sans",serif] tracking-[0.08em]';
    default:
      return 'font-serif tracking-[0.14em]';
  }
}

export const FeelTheTasteIntro: React.FC<FeelTheTasteIntroProps> = ({
  initialMode = 'auto',
  onComplete,
}) => {
  const [stage, setStage] = useState<'welcome' | 'particle' | 'particle-rest'>(
    initialMode === 'reverse' ? 'particle-rest' : 'welcome'
  );
  const [beatIndex, setBeatIndex] = useState(0);

  const overlayRef = useRef<HTMLDivElement>(null);
  const welcomeTextRef = useRef<HTMLDivElement>(null);
  const particleWrapRef = useRef<HTMLDivElement>(null);
  const transitioningRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);

  const currentBeat = WELCOME_SEQUENCE[beatIndex] ?? WELCOME_SEQUENCE[0];

  const exitToSite = useCallback(() => {
    if (transitioningRef.current) return;
    transitioningRef.current = true;

    if (!overlayRef.current) {
      onComplete();
      return;
    }

    gsap.to(overlayRef.current, {
      opacity: 0,
      duration: 0.45,
      ease: 'power2.out',
      onComplete: () => {
        onComplete();
      },
    });
  }, [onComplete]);

  const returnToWelcome = useCallback(() => {
    if (transitioningRef.current) return;
    transitioningRef.current = true;

    if (!particleWrapRef.current) {
      transitioningRef.current = false;
      setBeatIndex(0);
      setStage('welcome');
      return;
    }

    gsap.to(particleWrapRef.current, {
      opacity: 0,
      duration: 0.3,
      ease: 'power2.in',
      onComplete: () => {
        transitioningRef.current = false;
        setBeatIndex(0);
        setStage('welcome');
      },
    });
  }, []);

  // Lock background page scroll while intro is active
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Phase 1: Sequential Multilingual WELCOME greetings
  useEffect(() => {
    if (stage !== 'welcome') return;

    const timer = window.setTimeout(() => {
      if (beatIndex < WELCOME_SEQUENCE.length - 1) {
        setBeatIndex((prev) => prev + 1);
      } else {
        setStage('particle');
      }
    }, currentBeat.durationMs);

    return () => window.clearTimeout(timer);
  }, [stage, beatIndex, currentBeat.durationMs]);

  useEffect(() => {
    if (stage !== 'welcome' || !welcomeTextRef.current) return;
    gsap.fromTo(
      welcomeTextRef.current,
      { opacity: 0, y: 10, scale: 0.97 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: currentBeat.durationMs >= 500 ? 0.24 : 0.16,
        ease: 'power2.out',
      }
    );
  }, [stage, beatIndex, currentBeat.durationMs]);

  // Phase 2A: ParticleTitle ("feel the taste") gathers into crisp text, holds 1s, then enters home page
  useEffect(() => {
    if (stage !== 'particle') return;
    transitioningRef.current = false;

    if (particleWrapRef.current) {
      gsap.fromTo(
        particleWrapRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.32, ease: 'power2.out' }
      );
    }

    // Safety fallback if background tab throttles RAF
    const fallbackTimer = window.setTimeout(() => {
      exitToSite();
    }, 5200);

    return () => {
      window.clearTimeout(fallbackTimer);
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    };
  }, [stage, exitToSite]);

  const handleParticleTextComplete = useCallback(() => {
    if (stage !== 'particle' || holdTimerRef.current !== null) return;
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      exitToSite();
    }, 1000);
  }, [stage, exitToSite]);

  // Phase 2B: Reverse scroll-back entry fades cleanly into interactive ParticleTitle stage
  useEffect(() => {
    if (stage !== 'particle-rest') return;
    transitioningRef.current = false;

    if (overlayRef.current) {
      gsap.fromTo(
        overlayRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.35, ease: 'power2.out' }
      );
    }
    if (particleWrapRef.current) {
      gsap.set(particleWrapRef.current, { opacity: 1 });
    }
  }, [stage]);

  // Scroll navigation between intro stages and the main website
  useEffect(() => {
    let touchStartY = 0;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (transitioningRef.current) return;

      if (stage === 'particle-rest') {
        if (e.deltaY > 22) {
          exitToSite();
        } else if (e.deltaY < -42) {
          returnToWelcome();
        }
      } else if (e.deltaY > 36) {
        exitToSite();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0]?.clientY ?? 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (transitioningRef.current) return;
      const currentY = e.touches[0]?.clientY ?? touchStartY;
      const deltaY = touchStartY - currentY;

      if (stage === 'particle-rest') {
        if (deltaY > 36) {
          exitToSite();
        } else if (deltaY < -48) {
          returnToWelcome();
        }
      } else if (deltaY > 48) {
        exitToSite();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [stage, exitToSite, returnToWelcome]);

  const showParticleStage = stage === 'particle' || stage === 'particle-rest';

  return (
    <div
      ref={overlayRef}
      data-testid="feel-the-taste-intro"
      data-stage={stage}
      role="dialog"
      aria-modal="true"
      aria-label="Feel The Taste opening presentation"
      className="fixed inset-0 z-[70] bg-[#0C0C0E] text-[#F4F4F6] flex items-center justify-center overflow-hidden select-none"
    >
      {/* Phase 1: Multilingual WELCOME */}
      {stage === 'welcome' && (
        <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center max-w-4xl">
          <div className="w-2 h-2 rounded-full bg-[#B39455] mb-6 opacity-90" />
          <div
            ref={welcomeTextRef}
            data-testid="welcome-greeting"
            data-language={currentBeat.language}
            dir={currentBeat.dir}
            className={`text-4xl sm:text-6xl md:text-7xl lg:text-[84px] font-semibold text-[#FFF8E9] ${getBeatFontClass(
              currentBeat
            )}`}
          >
            {currentBeat.text}
          </div>
          <p className="mt-5 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase text-[#B39455]/90 font-medium">
            {currentBeat.language}
          </p>
        </div>
      )}

      {/* Phase 2: ParticleTitle ("FEEL THE TASTE") */}
      {showParticleStage && (
        <div
          ref={particleWrapRef}
          data-testid="particle-reveal-stage"
          className="relative z-10 w-full max-w-5xl px-4 flex flex-col items-center justify-center"
        >
          <ParticleTitle
            text="FEEL THE TASTE"
            theme="dark"
            onTextComplete={handleParticleTextComplete}
          />
        </div>
      )}

      {/* Bottom Guidance & Controls */}
      {stage === 'particle-rest' && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-4 text-[11px] tracking-[0.22em] uppercase text-[#F6EEDC]/75 whitespace-nowrap">
          <span>Scroll down to enter</span>
          <span aria-hidden="true" className="text-[#B39455]">·</span>
          <button
            type="button"
            onClick={returnToWelcome}
            className="text-[#B39455] hover:text-[#FFF8E9] transition-colors cursor-pointer"
          >
            Scroll up for Welcome
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={exitToSite}
        aria-label={stage === 'particle-rest' ? 'Enter website' : 'Skip opening animation'}
        className="fixed bottom-6 right-6 z-20 px-4 py-2 border border-[#F6EEDC]/25 bg-[#16161A]/80 backdrop-blur-sm text-[11px] tracking-[0.2em] uppercase text-[#F6EEDC]/80 hover:text-[#FFF8E9] hover:border-[#B39455] transition-colors cursor-pointer"
      >
        {stage === 'particle-rest' ? 'Enter Site' : 'Skip Intro'}
      </button>
    </div>
  );
};

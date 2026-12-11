'use client';

import React, { useEffect, useRef } from 'react';
import {
  createInitialCursorSpawnState,
  resolveTouchScrollSpawnPoint,
  shouldSpawnAtPoint,
} from './cursorMath';

interface CursorImageAsset {
  name: string;
  src: string;
  image: HTMLImageElement;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  vRot: number;
  alpha: number;
  scale: number;
  image: HTMLImageElement;
  size: number;
  update: () => void;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

const toSvgDataUri = (svg: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`;

export const DISH_CURSOR_ICONS: { name: string; src: string }[] = [
  {
    name: 'Chicken Biryani Handi',
    src: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
        <path d="M24 14c0-3 3-4 2-7M33 13c0-3 3-4 2-7M42 14c0-3 3-4 2-7" stroke="#B39455" stroke-width="2.4" stroke-linecap="round"/>
        <ellipse cx="32" cy="28" rx="19" ry="9" fill="#F9D56E" stroke="#291B17" stroke-width="2.5"/>
        <path d="M21 26l4-2M29 24l5 2M38 26l4-2M25 29l5 1M34 29l5-1" stroke="#D97724" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M31 23c-3-4-8-3-8 1 4 2 7 1 8-1z" fill="#3B874E" stroke="#291B17" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M32 23c3-4 8-3 8 1-4 2-7 1-8-1z" fill="#4BA35E" stroke="#291B17" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M12 29c0 16 8 26 20 26s20-10 20-26H12z" fill="#C45C36" stroke="#291B17" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M10 29h44" stroke="#B39455" stroke-width="4" stroke-linecap="round"/>
        <path d="M10 29h44" stroke="#291B17" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="25" cy="40" r="2" fill="#FFF8E9"/>
        <circle cx="32" cy="42" r="2" fill="#FFF8E9"/>
        <circle cx="39" cy="40" r="2" fill="#FFF8E9"/>
      </svg>
    `),
  },
  {
    name: 'Chicken Korma Bowl',
    src: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
        <ellipse cx="32" cy="29" rx="22" ry="10" fill="#FFF8E9" stroke="#291B17" stroke-width="2.5"/>
        <ellipse cx="32" cy="29" rx="18" ry="7.5" fill="#EA9B35" stroke="#291B17" stroke-width="1.8"/>
        <ellipse cx="26" cy="28" rx="4.5" ry="3" fill="#C95A2B" stroke="#291B17" stroke-width="1.6"/>
        <ellipse cx="37" cy="29" rx="5" ry="3.2" fill="#C95A2B" stroke="#291B17" stroke-width="1.6"/>
        <circle cx="32" cy="25" r="2.2" fill="#3B874E"/>
        <circle cx="29" cy="31" r="1.4" fill="#FFF8E9"/>
        <circle cx="35" cy="26" r="1.4" fill="#FFF8E9"/>
        <path d="M10 30c2 14 10 21 22 21s20-7 22-21" fill="#641D26" stroke="#291B17" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M23 51h18v4H23z" fill="#B39455" stroke="#291B17" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>
    `),
  },
  {
    name: 'Chicken Tikka Skewer',
    src: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
        <path d="M10 54L54 10" stroke="#B39455" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M10 54L54 10" stroke="#291B17" stroke-width="1.4" stroke-linecap="round"/>
        <rect x="16" y="37" width="11" height="11" rx="3.5" transform="rotate(-45 16 37)" fill="#C64527" stroke="#291B17" stroke-width="2.2"/>
        <rect x="25" y="29" width="9" height="9" rx="2.5" transform="rotate(-45 25 29)" fill="#4BA35E" stroke="#291B17" stroke-width="2.2"/>
        <rect x="31" y="22" width="11" height="11" rx="3.5" transform="rotate(-45 31 22)" fill="#D85B2B" stroke="#291B17" stroke-width="2.2"/>
        <rect x="40" y="15" width="8.5" height="8.5" rx="2.5" transform="rotate(-45 40 15)" fill="#F3C14B" stroke="#291B17" stroke-width="2.2"/>
        <circle cx="24" cy="36" r="1.3" fill="#291B17"/>
        <circle cx="39" cy="21" r="1.3" fill="#291B17"/>
      </svg>
    `),
  },
  {
    name: 'Royal Service Cloche',
    src: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
        <path d="M15 17l2-5 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#E8B84B"/>
        <circle cx="32" cy="18" r="4.5" fill="#B39455" stroke="#291B17" stroke-width="2.3"/>
        <path d="M12 43c0-11 9-21 20-21s20 10 20 21H12z" fill="#F2E2BF" stroke="#291B17" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M20 35c2-5 6-8 10-9" stroke="#FFF8E9" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="7" y="43" width="50" height="6" rx="3" fill="#B39455" stroke="#291B17" stroke-width="2.4"/>
        <path d="M16 49h32" stroke="#641D26" stroke-width="2.4" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    name: 'Tandoori Drumstick',
    src: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
        <path d="M19 42l-7 7a3.5 3.5 0 005 5l1.5-1.5A3.5 3.5 0 0023 47l4-4" fill="#FFF8E9" stroke="#291B17" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M23 39c-4-7 1-17 10-22 8-4.5 17-2 20 4 3.5 6.5.5 15.5-7 20-7.5 4.5-18.5 5-23-2z" fill="#C94E28" stroke="#291B17" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M36 22c4-1 8 0 10 3" stroke="#F6C86E" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="33" cy="31" r="1.8" fill="#FFF8E9"/>
        <circle cx="42" cy="33" r="1.5" fill="#291B17"/>
      </svg>
    `),
  },
  {
    name: 'Masala Chai Kulhad',
    src: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
        <path d="M27 16c0-3 3-4 2-7M36 16c0-3 3-4 2-7" stroke="#B39455" stroke-width="2.3" stroke-linecap="round"/>
        <path d="M17 24h30l-4 27c-.5 2.5-2.5 4-5 4H26c-2.5 0-4.5-1.5-5-4l-4-27z" fill="#C97343" stroke="#291B17" stroke-width="2.5" stroke-linejoin="round"/>
        <ellipse cx="32" cy="24" rx="15" ry="4.5" fill="#E8B97D" stroke="#291B17" stroke-width="2.3"/>
        <path d="M18 32h28" stroke="#641D26" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="32" cy="24" r="2" fill="#641D26"/>
      </svg>
    `),
  },
];

const TechCursor: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const dishImagesRef = useRef<CursorImageAsset[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let active = true;
    let rafId = 0;
    const spawnState = createInitialCursorSpawnState(window.scrollY);
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const syncCanvasSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);

    const preloadImages = async () => {
      const loaded = await Promise.all(
        DISH_CURSOR_ICONS.map(
          ({ name, src }) =>
            new Promise<CursorImageAsset | null>((resolve) => {
              const img = new Image();
              img.onload = () => resolve({ name, src, image: img });
              img.onerror = () => resolve(null);
              img.src = src;
            })
        )
      );
      if (!active) return;
      dishImagesRef.current = loaded.filter(
        (asset): asset is CursorImageAsset => asset !== null
      );
    };

    const animate = () => {
      if (!active) return;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.update();
        if (p.alpha <= 0.01) {
          particles.splice(i, 1);
          continue;
        }
        p.draw(ctx);
      }

      if (particles.length > 0) {
        rafId = window.requestAnimationFrame(animate);
      } else {
        rafId = 0;
      }
    };

    const ensureAnimating = () => {
      if (rafId === 0 && active) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const spawnParticle = (x: number, y: number, driftBoost = 1) => {
      const assets = dishImagesRef.current;
      if (assets.length === 0) return;

      const randomDish = assets[Math.floor(Math.random() * assets.length)];
      const size = 28 + Math.random() * 10;

      const particle: Particle = {
        x,
        y,
        vx: (Math.random() - 0.5) * 0.75 * driftBoost,
        vy: (-0.7 - Math.random() * 0.5) * driftBoost,
        rotation: (Math.random() - 0.5) * 0.34,
        vRot: (Math.random() - 0.5) * 0.018,
        alpha: 0.96,
        scale: 0.72,
        image: randomDish.image,
        size,
        update() {
          this.x += this.vx;
          this.y += this.vy;
          this.rotation += this.vRot;
          this.scale = Math.min(1.04, this.scale + 0.04);
          this.alpha -= 0.018;
        },
        draw(context: CanvasRenderingContext2D) {
          context.save();
          context.globalAlpha = Math.max(0, this.alpha);
          context.translate(this.x, this.y);
          context.rotate(this.rotation);
          context.scale(this.scale, this.scale);
          context.drawImage(
            this.image,
            -this.size / 2,
            -this.size / 2,
            this.size,
            this.size
          );
          context.restore();
        },
      };

      if (particlesRef.current.length > 36) {
        particlesRef.current.shift();
      }
      particlesRef.current.push(particle);
      ensureAnimating();
    };

    const onMouseMove = (e: MouseEvent) => {
      const now = performance.now();
      if (!shouldSpawnAtPoint(spawnState, e.clientX, e.clientY, now, 26, 75)) {
        return;
      }
      spawnParticle(e.clientX, e.clientY);
    };

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      spawnState.lastTouchX = touch.clientX;
      spawnState.lastTouchY = touch.clientY;
      spawnState.lastTouchAt = performance.now();
    };

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      const now = performance.now();
      spawnState.lastTouchX = touch.clientX;
      spawnState.lastTouchY = touch.clientY;
      spawnState.lastTouchAt = now;

      if (!shouldSpawnAtPoint(spawnState, touch.clientX, touch.clientY, now, 20, 55)) {
        return;
      }
      spawnParticle(touch.clientX, touch.clientY, 1.15);
    };

    const onScroll = () => {
      const now = performance.now();
      const pt = resolveTouchScrollSpawnPoint(
        spawnState,
        window.scrollY,
        now,
        window.innerWidth,
        window.innerHeight,
        isCoarsePointer
      );
      if (!pt) return;
      const jitterX = (Math.random() - 0.5) * 34;
      const jitterY = (Math.random() - 0.5) * 20;
      spawnParticle(pt.x + jitterX, pt.y + jitterY, 1.2);
    };

    void preloadImages();
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      active = false;
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('resize', syncCanvasSize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('scroll', onScroll);
      particlesRef.current = [];
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="dish-cursor-canvas"
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-50"
    />
  );
};

export const DishCursor = TechCursor;
export default TechCursor;

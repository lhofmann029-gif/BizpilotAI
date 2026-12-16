import { useEffect, useRef } from 'react';

interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  life: number;
  maxLife: number;
  hue: 'emerald' | 'mint';
}

export function CursorAuroraCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const particles: SmokeParticle[] = [];
    const MAX_PARTICLES = 64;

    let targetX = width * 0.5;
    let targetY = height * 0.35;
    let smoothX = targetX;
    let smoothY = targetY;
    let hasMoved = false;

    const spawnParticle = (x: number, y: number, vxBias = 0, vyBias = 0) => {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.15 + Math.random() * 0.45;
      particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * speed + vxBias * 0.12,
        vy: Math.sin(angle) * speed - 0.25 + vyBias * 0.12,
        radius: 18 + Math.random() * 14,
        maxRadius: 68 + Math.random() * 44,
        alpha: 0.14 + Math.random() * 0.08,
        life: 0,
        maxLife: 48 + Math.random() * 26,
        hue: Math.random() > 0.45 ? 'emerald' : 'mint',
      });
    };

    const handleMouseMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!hasMoved) {
        smoothX = targetX;
        smoothY = targetY;
        hasMoved = true;
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    let frameId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);

      if (hasMoved) {
        const dx = targetX - smoothX;
        const dy = targetY - smoothY;
        const dist = Math.hypot(dx, dy);

        smoothX += dx * 0.24;
        smoothY += dy * 0.24;

        if (dist > 2) {
          const steps = Math.min(3, Math.max(1, Math.floor(dist / 16)));
          for (let s = 0; s < steps; s++) {
            const t = (s + 1) / steps;
            spawnParticle(
              smoothX - dx * (1 - t) * 0.5,
              smoothY - dy * (1 - t) * 0.5,
              dx * 0.08,
              dy * 0.08
            );
          }
        }
      }

      // Soft ambient cursor glow
      if (hasMoved) {
        const aura = ctx.createRadialGradient(smoothX, smoothY, 0, smoothX, smoothY, 130);
        aura.addColorStop(0, 'rgba(52, 211, 153, 0.10)');
        aura.addColorStop(0.45, 'rgba(16, 185, 129, 0.04)');
        aura.addColorStop(1, 'rgba(4, 11, 24, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(smoothX, smoothY, 130, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += 1;

        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }

        const progress = p.life / p.maxLife;
        const easeOut = 1 - Math.pow(1 - progress, 2);
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy *= 0.985;

        const currentRadius = p.radius + (p.maxRadius - p.radius) * easeOut;
        const fade = Math.sin(progress * Math.PI) * (1 - progress * 0.35);
        const currentAlpha = p.alpha * Math.max(0, fade);

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, currentRadius);
        if (p.hue === 'emerald') {
          grad.addColorStop(0, `rgba(16, 185, 129, ${currentAlpha})`);
          grad.addColorStop(0.45, `rgba(16, 185, 129, ${currentAlpha * 0.45})`);
          grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
        } else {
          grad.addColorStop(0, `rgba(52, 211, 153, ${currentAlpha})`);
          grad.addColorStop(0.45, `rgba(52, 211, 153, ${currentAlpha * 0.4})`);
          grad.addColorStop(1, 'rgba(52, 211, 153, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      frameId = window.requestAnimationFrame(render);
    };

    frameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 no-print"
    />
  );
}

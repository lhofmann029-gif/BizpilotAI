import { useEffect, useRef } from 'react';
import type { ThemeMode } from '../types';

interface CursorAuroraCanvasProps {
  enabled: boolean;
  theme: ThemeMode;
}

interface TrailNode {
  x: number;
  y: number;
  width: number;
  life: number;
  maxLife: number;
}

interface LiquidDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  life: number;
  maxLife: number;
  bright: boolean;
}

export function CursorAuroraCanvas({ enabled, theme }: CursorAuroraCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const isDark = theme === 'dark';

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const nodes: TrailNode[] = [];
    const droplets: LiquidDroplet[] = [];
    const MAX_NODES = reducedMotion ? 28 : 56;
    const MAX_DROPLETS = reducedMotion ? 24 : 68;

    let targetX = width * 0.5;
    let targetY = height * 0.35;
    let smoothX = targetX;
    let smoothY = targetY;
    let hasMoved = false;
    let smoothSpeed = 0;
    let tipOpacity = 0;
    let isTouchActive = false;

    const pushNode = (x: number, y: number, speed: number) => {
      if (nodes.length >= MAX_NODES) {
        nodes.shift();
      }
      const velocityWidth = Math.min(58, Math.max(22, 24 + speed * 0.7));
      nodes.push({
        x,
        y,
        width: velocityWidth,
        life: 0,
        maxLife: reducedMotion ? 34 : 54,
      });
    };

    const spawnDroplet = (x: number, y: number, vxBias: number, vyBias: number) => {
      if (droplets.length >= MAX_DROPLETS) {
        droplets.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const drift = 0.25 + Math.random() * 0.65;
      droplets.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * drift + vxBias * 0.12,
        vy: Math.sin(angle) * drift + vyBias * 0.12 - 0.2,
        radius: 18 + Math.random() * 18,
        maxRadius: 56 + Math.random() * 54,
        alpha: isDark ? 0.44 + Math.random() * 0.34 : 0.26 + Math.random() * 0.22,
        life: 0,
        maxLife: 46 + Math.random() * 30,
        bright: Math.random() > 0.45,
      });
    };

    const feedPointer = (clientX: number, clientY: number, resetOrigin = false) => {
      targetX = clientX;
      targetY = clientY;
      tipOpacity = 1;
      if (!hasMoved || resetOrigin) {
        smoothX = targetX;
        smoothY = targetY;
        hasMoved = true;
        pushNode(smoothX, smoothY, 10);
        spawnDroplet(smoothX, smoothY, 0, 0);
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      isTouchActive = false;
      feedPointer(e.clientX, e.clientY);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (!e.touches || e.touches.length === 0) return;
      isTouchActive = true;
      feedPointer(e.touches[0].clientX, e.touches[0].clientY, true);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!e.touches || e.touches.length === 0) return;
      isTouchActive = true;
      feedPointer(e.touches[0].clientX, e.touches[0].clientY);
    };

    const handleTouchEnd = () => {
      isTouchActive = false;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    // Adaptive RGB stops for Dark Mode (difference blend) vs Crisp Bright Mode (multiply blend)
    const primaryRgb = isDark ? '52, 211, 153' : '16, 185, 129';
    const highlightRgb = isDark ? '167, 243, 208' : '110, 231, 183';

    let frameId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);

      if (hasMoved) {
        const dx = targetX - smoothX;
        const dy = targetY - smoothY;
        const dist = Math.hypot(dx, dy);

        smoothX += dx * 0.32;
        smoothY += dy * 0.32;
        smoothSpeed = smoothSpeed * 0.72 + dist * 0.28;

        if (dist > 1.2) {
          pushNode(smoothX, smoothY, smoothSpeed);
          const dropletCount = Math.min(3, Math.max(1, Math.floor(dist / 16)));
          for (let i = 0; i < dropletCount; i++) {
            const t = (i + 1) / dropletCount;
            spawnDroplet(
              smoothX - dx * (1 - t) * 0.45,
              smoothY - dy * (1 - t) * 0.45,
              dx * 0.08,
              dy * 0.08
            );
          }
        }
      }

      for (let i = nodes.length - 1; i >= 0; i--) {
        nodes[i].life += 1;
        if (nodes[i].life >= nodes[i].maxLife) {
          nodes.splice(i, 1);
        }
      }

      // 1. Soft radial liquid droplets
      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i];
        d.life += 1;
        if (d.life >= d.maxLife) {
          droplets.splice(i, 1);
          continue;
        }

        const progress = d.life / d.maxLife;
        const easeOut = 1 - Math.pow(1 - progress, 2);
        d.x += d.vx;
        d.y += d.vy;
        d.vx *= 0.96;
        d.vy *= 0.96;

        const r = d.radius + (d.maxRadius - d.radius) * easeOut;
        const fade = Math.pow(1 - progress, 1.5);
        const alpha = d.alpha * fade;

        const grad = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, r);
        if (d.bright) {
          grad.addColorStop(0, `rgba(${highlightRgb}, ${alpha})`);
          grad.addColorStop(0.45, `rgba(${primaryRgb}, ${alpha * 0.65})`);
          grad.addColorStop(1, `rgba(${primaryRgb}, 0)`);
        } else {
          grad.addColorStop(0, `rgba(${primaryRgb}, ${alpha})`);
          grad.addColorStop(0.5, `rgba(${primaryRgb}, ${alpha * 0.4})`);
          grad.addColorStop(1, `rgba(${primaryRgb}, 0)`);
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Smooth connected liquid ribbon stroke along cursor/touch path
      if (nodes.length >= 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 1; i < nodes.length; i++) {
          const prev = nodes[i - 1];
          const curr = nodes[i];
          const next = nodes[i + 1] ?? curr;

          const midX = (curr.x + next.x) * 0.5;
          const midY = (curr.y + next.y) * 0.5;

          const lifeRatio = 1 - curr.life / curr.maxLife;
          const headTaper = i / nodes.length;
          const strength = Math.max(0, lifeRatio * (0.25 + headTaper * 0.75));
          const strokeWidth = Math.max(2, curr.width * strength);

          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
          ctx.lineWidth = strokeWidth;
          ctx.strokeStyle = `rgba(${primaryRgb}, ${(isDark ? 0.72 : 0.4) * strength})`;
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
          ctx.lineWidth = Math.max(1.5, strokeWidth * 0.46);
          ctx.strokeStyle = `rgba(${highlightRgb}, ${(isDark ? 0.9 : 0.52) * strength})`;
          ctx.stroke();
        }
      }

      // 3. Smooth leading liquid droplet at cursor/finger tip
      if (hasMoved) {
        if (!isTouchActive && tipOpacity > 0.01) {
          tipOpacity *= 0.94;
        }
        if (tipOpacity > 0.01) {
          const tipRadius = Math.min(72, 40 + smoothSpeed * 0.58);
          const tipGrad = ctx.createRadialGradient(
            smoothX,
            smoothY,
            0,
            smoothX,
            smoothY,
            tipRadius
          );
          tipGrad.addColorStop(
            0,
            `rgba(${highlightRgb}, ${(isDark ? 0.92 : 0.5) * tipOpacity})`
          );
          tipGrad.addColorStop(
            0.42,
            `rgba(${primaryRgb}, ${(isDark ? 0.65 : 0.35) * tipOpacity})`
          );
          tipGrad.addColorStop(1, `rgba(${primaryRgb}, 0)`);
          ctx.fillStyle = tipGrad;
          ctx.beginPath();
          ctx.arc(smoothX, smoothY, tipRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      frameId = window.requestAnimationFrame(render);
    };

    frameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [enabled, theme]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 w-screen h-screen pointer-events-none z-50 no-print ${
        theme === 'dark' ? 'mix-blend-difference' : 'mix-blend-multiply'
      }`}
    />
  );
}

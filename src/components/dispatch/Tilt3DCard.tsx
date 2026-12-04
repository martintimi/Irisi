'use client';

import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
  glowColor?: 'gold' | 'emerald' | 'sky';
  onClick?: () => void;
}

/**
 * Tactile 3D Spatial Perspective Card powered by Framer Motion springs
 * Smoothly tilts in 3D space on mouse hover or touch drag with a tracking metallic sheen.
 */
export function Tilt3DCard({
  children,
  className = '',
  intensity = 8,
  glowColor = 'gold',
  onClick,
}: Tilt3DCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const [isHovering, setIsHovering] = useState(false);

  const rotateX = useSpring(useTransform(mouseY, [0, 1], [intensity, -intensity]), {
    stiffness: 240,
    damping: 22,
  });
  const rotateY = useSpring(useTransform(mouseX, [0, 1], [-intensity, intensity]), {
    stiffness: 240,
    damping: 22,
  });

  const sheenX = useTransform(mouseX, [0, 1], ['0%', '100%']);
  const sheenY = useTransform(mouseY, [0, 1], ['0%', '100%']);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    mouseX.set(px);
    mouseY.set(py);
  };

  const handlePointerLeave = () => {
    setIsHovering(false);
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  const glowRgba =
    glowColor === 'emerald'
      ? 'rgba(16, 185, 129, 0.22)'
      : glowColor === 'sky'
      ? 'rgba(56, 189, 248, 0.20)'
      : 'rgba(230, 195, 103, 0.22)';

  return (
    <div style={{ perspective: '1100px' }} className="w-full">
      <motion.div
        ref={cardRef}
        onClick={onClick}
        onPointerEnter={() => setIsHovering(true)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
        }}
        whileTap={onClick ? { scale: 0.985 } : undefined}
        className={`relative overflow-hidden transition-shadow duration-300 ${className}`}
      >
        {/* Dynamic Metallic Specular Sheen */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
          style={{
            opacity: isHovering ? 1 : 0,
            background: useTransform(
              [sheenX, sheenY],
              ([x, y]) => `radial-gradient(circle at ${x} ${y}, ${glowRgba}, transparent 60%)`
            ),
          }}
        />
        <div className="relative z-20">{children}</div>
      </motion.div>
    </div>
  );
}

interface KineticDispatchButtonProps {
  label: string;
  sublabel?: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: 'gold' | 'emerald' | 'obsidian';
  icon?: React.ReactNode;
  className?: string;
}

export function KineticDispatchButton({
  label,
  sublabel,
  onClick,
  disabled = false,
  loading = false,
  tone = 'gold',
  icon,
  className = '',
}: KineticDispatchButtonProps) {
  const toneClasses =
    tone === 'emerald'
      ? 'bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 text-black shadow-lg shadow-emerald-500/20'
      : tone === 'obsidian'
      ? 'bg-zinc-900 text-white border border-white/15 hover:border-[var(--gold-accent)]/50'
      : 'bg-gradient-to-r from-[#d4af37] via-[#f1d88a] to-[#c99b2e] text-black shadow-lg shadow-[#d4af37]/20';

  return (
    <motion.button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      whileHover={{ scale: disabled || loading ? 1 : 1.015, y: disabled || loading ? 0 : -1 }}
      whileTap={{ scale: disabled || loading ? 1 : 0.97 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className={`group relative overflow-hidden w-full rounded-2xl px-4 py-3.5 font-mono-luxury uppercase tracking-wider text-xs font-bold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 ${toneClasses} ${className}`}
    >
      {/* Animated Shimmer Sweep */}
      {!disabled && !loading && (
        <motion.span
          aria-hidden="true"
          initial={{ x: '-120%' }}
          animate={{ x: '220%' }}
          transition={{ repeat: Infinity, repeatDelay: 2.6, duration: 1.4, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent skew-x-[-20deg]"
        />
      )}
      <span className="relative z-10 flex items-center gap-2">
        {icon}
        <span className="flex flex-col items-start text-left leading-tight">
          <span>{loading ? 'Updating Live Status...' : label}</span>
          {sublabel && !loading && (
            <span className="text-[9.5px] opacity-75 normal-case tracking-normal font-normal">
              {sublabel}
            </span>
          )}
        </span>
      </span>
    </motion.button>
  );
}

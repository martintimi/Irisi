'use client';

import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
  onClick?: () => void;
}

/**
 * Refined Quiet-Luxury Tactile 3D Perspective Card
 * Matches ÌRÍSÍ's gallery-white / theme-aware cards with restrained studio depth & subtle sheen.
 */
export function Tilt3DCard({
  children,
  className = '',
  intensity = 3.5,
  onClick,
}: Tilt3DCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const [isHovering, setIsHovering] = useState(false);

  const rotateX = useSpring(useTransform(mouseY, [0, 1], [intensity, -intensity]), {
    stiffness: 260,
    damping: 26,
  });
  const rotateY = useSpring(useTransform(mouseX, [0, 1], [-intensity, intensity]), {
    stiffness: 260,
    damping: 26,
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

  return (
    <div style={{ perspective: '1200px' }} className="w-full">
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
        whileTap={onClick ? { scale: 0.988 } : undefined}
        className={`relative overflow-hidden transition-shadow duration-300 ${className}`}
      >
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
          style={{
            opacity: isHovering ? 1 : 0,
            background: useTransform(
              [sheenX, sheenY],
              ([x, y]) =>
                `radial-gradient(circle at ${x} ${y}, rgba(196, 151, 46, 0.08), transparent 62%)`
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
  tone?: 'primary' | 'emerald' | 'secondary';
  icon?: React.ReactNode;
  className?: string;
}

export function KineticDispatchButton({
  label,
  sublabel,
  onClick,
  disabled = false,
  loading = false,
  tone = 'primary',
  icon,
  className = '',
}: KineticDispatchButtonProps) {
  const toneClasses =
    tone === 'emerald'
      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
      : tone === 'secondary'
      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)]'
      : 'bg-[var(--text-primary)] text-[var(--bg-primary)] hover:opacity-90 shadow-sm';

  return (
    <motion.button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      whileHover={{ scale: disabled || loading ? 1 : 1.01 }}
      whileTap={{ scale: disabled || loading ? 1 : 0.98 }}
      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
      className={`relative overflow-hidden w-full rounded-full px-5 py-3.5 font-mono-luxury uppercase tracking-[0.12em] text-[11px] flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 ${toneClasses} ${className}`}
    >
      <span className="relative z-10 flex items-center gap-2">
        {icon}
        <span className="flex flex-col items-start text-left leading-tight">
          <span>{loading ? 'Updating...' : label}</span>
          {sublabel && !loading && (
            <span className="text-[9.5px] opacity-75 normal-case tracking-normal font-sans font-light">
              {sublabel}
            </span>
          )}
        </span>
      </span>
    </motion.button>
  );
}

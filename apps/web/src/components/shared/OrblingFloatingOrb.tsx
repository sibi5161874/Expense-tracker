'use client';

import { motion } from 'framer-motion';
import { Orbling } from '@/components/orbling';
import type { OrblingMood } from '@/hooks/useOrblingMood';
import { useOrblingPalette } from '@/hooks/useOrblingPalette';

interface OrblingFloatingOrbProps {
  mood: OrblingMood;
  isOpen: boolean;
  onTap: () => void;
  onCloseTap: () => void;
  onHover: () => void;
}

/**
 * Desktop launcher orb, bottom-right on authenticated viewports (>= md).
 * On mobile viewports (< md), the orb lives in MobileHeader next to the user avatar
 * so it never overlaps the bottom nav "+" FAB or the AI chat panel.
 */
export function OrblingFloatingOrb({ mood, isOpen, onTap, onCloseTap, onHover }: OrblingFloatingOrbProps) {
  const palette = useOrblingPalette();

  return (
    <motion.button
      type="button"
      onClick={isOpen ? onCloseTap : onTap}
      onMouseEnter={onHover}
      whileTap={{ scale: 0.95 }}
      aria-label={isOpen ? 'Close KashMap Assistant' : 'Open KashMap Assistant'}
      className="fixed right-6 bottom-6 z-30 hidden size-14 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:flex"
    >
      <Orbling mood={mood} size={48} palette={palette} heat label="KashMap Assistant" />
    </motion.button>
  );
}

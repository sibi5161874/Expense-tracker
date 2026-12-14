'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useOrblingMood, type OrblingMood } from '@/hooks/useOrblingMood';
import type { OrblingMoodAction } from '@repo/shared/logic';

interface AiChatContextValue {
  open: boolean;
  mood: OrblingMood;
  isHiddenRoute: boolean;
  hasOpenModal: boolean;
  act: (action: OrblingMoodAction) => void;
  handleTap: () => void;
  handleClose: () => void;
  handleHover: () => void;
}

const AiChatContext = createContext<AiChatContextValue | null>(null);

export function AiChatProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [hasOpenModal, setHasOpenModal] = useState(false);
  const [mood, act] = useOrblingMood('idle');

  useEffect(() => {
    const checkModal = () => {
      const dialog = document.querySelector('[role="dialog"]:not([data-chat-panel="true"]), [data-slot="dialog-content"]');
      setHasOpenModal(!!dialog);
    };
    checkModal();
    const observer = new MutationObserver(checkModal);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    return () => observer.disconnect();
  }, []);

  const isHiddenRoute =
    pathname?.startsWith('/settings') ||
    pathname?.startsWith('/config') ||
    pathname?.startsWith('/auth') ||
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password';

  const handleHover = useCallback(() => {
    act({ type: 'HOVERED' });
  }, [act]);

  const handleTap = useCallback(() => {
    act({ type: 'TAP' });
    setTimeout(() => {
      setOpen(true);
      act({ type: 'OPENED' });
    }, 400);
  }, [act]);

  const handleClose = useCallback(() => {
    setOpen(false);
    act({ type: 'CLOSED' });
  }, [act]);

  return (
    <AiChatContext.Provider
      value={{
        open,
        mood,
        isHiddenRoute: Boolean(isHiddenRoute),
        hasOpenModal,
        act,
        handleTap,
        handleClose,
        handleHover,
      }}
    >
      {children}
    </AiChatContext.Provider>
  );
}

export function useAiChatContext(): AiChatContextValue {
  const ctx = useContext(AiChatContext);
  if (!ctx) {
    throw new Error('useAiChatContext must be used inside AiChatProvider');
  }
  return ctx;
}

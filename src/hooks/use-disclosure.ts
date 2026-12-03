"use client";

import { useCallback, useState } from "react";

export type Disclosure = {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  setOpen: (next: boolean) => void;
};

/**
 * Minimal open/closed state used by inline editors and collapsible forms.
 * Kept in `src/hooks` so the behaviour is shared rather than reimplemented.
 */
export function useDisclosure(initial = false): Disclosure {
  const [isOpen, setOpen] = useState(initial);

  const open = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((current) => !current), []);

  return { isOpen, open, close, toggle, setOpen };
}
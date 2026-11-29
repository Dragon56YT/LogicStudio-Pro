import React, { useEffect, useRef } from 'react';

interface ModalShellProps {
  id: string;
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  closeLabel: string;
  wide?: boolean;
  maxWidth?: number;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

export const ModalShell: React.FC<ModalShellProps> = ({
  id,
  open,
  onClose,
  title,
  closeLabel,
  wide = false,
  maxWidth,
  initialFocusRef,
  children,
  footer
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      wasOpenRef.current = true;
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      requestAnimationFrame(() => {
        if (initialFocusRef?.current && initialFocusRef.current.isConnected) {
          initialFocusRef.current.focus();
          if (initialFocusRef.current instanceof HTMLInputElement) {
            initialFocusRef.current.select();
          }
          return;
        }
        const card = cardRef.current;
        if (!card) return;
        const focusables = card.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
        if (focusables.length > 0) {
          focusables[0].focus();
        } else {
          card.focus();
        }
      });
    } else if (!open && wasOpenRef.current) {
      wasOpenRef.current = false;
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        requestAnimationFrame(() => prev.focus());
      }
    }
  }, [open, initialFocusRef]);

  useEffect(() => {
    return () => {
      if (wasOpenRef.current) {
        const prev = previousFocusRef.current;
        if (prev && prev.isConnected && typeof prev.focus === 'function') {
          prev.focus();
        }
      }
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const card = cardRef.current;
    if (!card) return;
    const focusables = Array.from(card.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      el => el.offsetParent !== null || el === document.activeElement
    );
    if (focusables.length === 0) {
      e.preventDefault();
      card.focus();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (e.shiftKey) {
      if (!active || active === first || !card.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (!active || active === last || !card.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  };

  if (!open) return null;

  return (
    <div
      id={id}
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      onKeyDown={handleKeyDown}
      onPointerDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={cardRef}
        className={`modal-card${wide ? ' wide' : ''}`}
        style={maxWidth ? { maxWidth } : undefined}
        tabIndex={-1}
      >
        <div className="modal-header">
          <div id={`${id}-title`} className="modal-title">
            {title}
          </div>
          <button
            type="button"
            className="btn btn-icon modal-close"
            aria-label={closeLabel}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
};

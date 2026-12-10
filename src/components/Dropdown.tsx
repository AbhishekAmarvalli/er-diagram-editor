import { useEffect, useRef, useState, type ReactNode } from 'react';

type DropdownProps = {
  label: ReactNode;
  title?: string;
  align?: 'left' | 'right';
  children: (close: () => void) => ReactNode;
};

/**
 * A small accessible dropdown used by the toolbar's File and Tools menus.
 * It closes on outside click and Esc, so it behaves like a real menu without
 * pulling in a menu library.
 */
export default function Dropdown({ label, title, align = 'left', children }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current || rootRef.current.contains(event.target as Node)) return;
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div className={`menu${align === 'right' ? ' menu--right' : ''}`} ref={rootRef}>
      <button
        type="button"
        className={`button menu__trigger${open ? ' is-open' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={title}
        onClick={() => setOpen((current) => !current)}
      >
        {label}
        <span className="menu__caret" aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <div className="menu__panel" role="menu">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  children,
  hint,
  onClick,
  disabled,
  checked,
}: {
  children: ReactNode;
  hint?: string;
  onClick: () => void;
  disabled?: boolean;
  checked?: boolean;
}) {
  return (
    <button
      type="button"
      className="menu__item"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
    >
      <span className="menu__check" aria-hidden="true">
        {checked ? '✓' : ''}
      </span>
      <span className="menu__label">{children}</span>
      {hint && <span className="menu__hint">{hint}</span>}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="menu__sep" role="separator" />;
}

export function MenuSection({ children }: { children: ReactNode }) {
  return <div className="menu__section">{children}</div>;
}

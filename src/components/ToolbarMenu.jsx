import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function ToolbarMenu({ label, options, value, onChange, disabled, className = '' }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const container = useRef(null);
  const trigger = useRef(null);
  const list = useRef(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open || disabled) return;
    (list.current?.querySelector('[aria-current="true"]') || list.current?.querySelector('button'))?.focus();
    const dismiss = (event) => {
      if (!container.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open, disabled]);

  const handleKeys = (event) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current.focus();
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const buttons = Array.from(list.current.querySelectorAll('button'));
      const index = buttons.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : index < 0 ? Math.max(0, options.findIndex((option) => option.value === value))
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }
  };

  return (
    <div ref={container} className={`relative min-w-0 ${className}`} onKeyDown={handleKeys}>
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-expanded={open && !disabled}
        aria-controls={open && !disabled ? id : undefined}
        disabled={disabled}
        className="flex w-full min-w-0 items-center gap-2 rounded-md border border-[#555] bg-[#303030] px-2.5 py-1.5 text-left text-xs text-white hover:border-[#888] focus-visible:outline focus-visible:outline-blue-400 disabled:opacity-50"
        onClick={() => setOpen((previous) => !previous)}
      >
        <span className="min-w-0 flex-1 truncate" title={selected?.label}>{selected?.label || label}</span>
        <ChevronDown size={14} className={`shrink-0 text-[#aaa] ${open && !disabled ? 'rotate-180' : ''}`} />
      </button>
      {open && !disabled && (
        <div id={id} ref={list} role="group" aria-label={label}
          className="absolute left-0 top-full z-20 mt-1 grid max-h-[min(44dvh,18rem)] w-full gap-0.5 overflow-y-auto overscroll-contain rounded-lg border border-[#555] bg-[#242424] p-1 shadow-xl">
          {options.map((option) => {
            const current = option.value === value;
            return (
              <button key={option.value} type="button" aria-current={current ? 'true' : undefined}
                className={`flex min-w-0 items-start gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-[#3a3a3a] focus-visible:outline focus-visible:outline-blue-400 ${current ? 'bg-blue-500/15 text-blue-200' : 'text-[#ddd]'}`}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                  trigger.current.focus();
                }}>
                <Check size={13} className={`mt-0.5 shrink-0 ${current ? '' : 'invisible'}`} />
                <span className="min-w-0 break-words">{option.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

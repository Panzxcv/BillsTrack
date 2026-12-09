import { useEffect, useRef, useState } from 'react';
import { flushPendingMonthWrites } from '../services/storageSync';
import { formatBaht } from '../utils/i18n';

interface EditableAmountProps {
  value: number;
  isAdmin: boolean;
  onChange: (nextValue: number) => void;
  prefix?: string;
  className?: string;
  ariaLabel?: string;
}

export function EditableAmount({
  value,
  isAdmin,
  onChange,
  prefix = '',
  className = '',
  ariaLabel,
}: EditableAmountProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const initialValueRef = useRef<number>(value);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editing) {
      setDraft(String(value));
    }
  }, [value, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const parseDraft = (raw: string, fallback: number): number => {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    if (cleaned === '') return 0;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : fallback;
  };

  const handleInputChange = (nextRaw: string) => {
    setDraft(nextRaw);
    const nextNum = parseDraft(nextRaw, value);
    if (nextNum !== value) {
      // Optimistically update UI state immediately; Firestore field patch is debounced 200ms upstream
      onChange(nextNum);
    }
  };

  const commit = () => {
    setEditing(false);
    const clean = parseDraft(draft, initialValueRef.current);
    if (clean !== value) {
      onChange(clean);
    }
    setDraft(String(clean));
    // Flush any queued debounced Firestore write immediately on blur / Enter
    flushPendingMonthWrites();
  };

  const cancel = () => {
    setEditing(false);
    const original = initialValueRef.current;
    setDraft(String(original));
    if (original !== value) {
      onChange(original);
    }
  };

  if (!isAdmin) {
    return (
      <span className={`font-mono-num ${className}`}>
        {prefix}
        {formatBaht(value)}
      </span>
    );
  }

  if (editing) {
    return (
      <div className="inline-flex items-center">
        <input
          ref={inputRef}
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          aria-label={ariaLabel}
          value={draft}
          onChange={(e) => handleInputChange(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commit();
            } else if (e.key === 'Escape') {
              cancel();
            }
          }}
          className="w-24 text-right font-mono-num text-sm font-medium bg-[#0B0E14] text-zinc-50 border border-emerald-500/60 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        initialValueRef.current = value;
        setDraft(String(value));
        setEditing(true);
      }}
      aria-label={ariaLabel}
      className={`font-mono-num inline-flex items-center justify-end px-2 py-1 -mr-2 rounded-lg border border-transparent hover:border-white/[0.14] hover:bg-white/[0.04] transition-colors cursor-text ${className}`}
    >
      {prefix}
      {formatBaht(value)}
    </button>
  );
}

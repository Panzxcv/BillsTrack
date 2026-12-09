import { useEffect, useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';
import { DEFAULT_ADMIN_PIN } from '../services/storageSync';
import type { Language } from '../types';
import { COPY } from '../utils/i18n';

interface PinModalProps {
  isOpen: boolean;
  lang: Language;
  expectedPin: string;
  onSuccess: () => void;
  onClose: () => void;
}

export function PinModal({
  isOpen,
  lang,
  expectedPin,
  onSuccess,
  onClose,
}: PinModalProps) {
  const t = COPY[lang];
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setDigits('');
      setError(false);
    }
  }, [isOpen]);

  const handleDigit = (digit: string) => {
    if (digits.length >= 4) return;
    const next = digits + digit;
    setDigits(next);
    setError(false);

    if (next.length === 4) {
      if (next === expectedPin) {
        onSuccess();
      } else {
        setError(true);
        window.setTimeout(() => {
          setDigits('');
        }, 420);
      }
    }
  };

  const handleBackspace = () => {
    setError(false);
    setDigits((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (/^\d$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!isOpen) return null;

  const keypad = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[calc(100vw-1.5rem)] sm:max-w-sm max-h-[82vh] overflow-y-auto rounded-2xl bg-[#131822] border border-white/[0.1] p-5 sm:p-6 space-y-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 id="pin-modal-title" className="font-display text-base font-semibold text-zinc-50">
                {t.pinTitle}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">{t.pinSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 PIN Indicators */}
        <div className="flex flex-col items-center gap-2 py-1">
          <div className="flex items-center gap-3.5">
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < digits.length;
              return (
                <div
                  key={idx}
                  className={`w-12 h-12 rounded-xl border flex items-center justify-center transition-all ${
                    error
                      ? 'border-rose-500 bg-rose-500/15'
                      : filled
                      ? 'border-emerald-400 bg-emerald-500/15'
                      : 'border-white/[0.12] bg-[#0B0E14]'
                  }`}
                >
                  <div
                    className={`w-3 h-3 rounded-full transition-transform ${
                      error
                        ? 'bg-rose-400 scale-100'
                        : filled
                        ? 'bg-emerald-400 scale-100'
                        : 'bg-zinc-700 scale-50'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          <div className="min-h-[20px] text-center">
            {error ? (
              <p className="text-xs text-rose-400 font-medium">{t.pinWrong}</p>
            ) : expectedPin === DEFAULT_ADMIN_PIN ? (
              <p className="text-xs text-zinc-500">{t.pinDefaultHint}</p>
            ) : null}
          </div>
        </div>

        {/* Tactile Numpad */}
        <div className="grid grid-cols-3 gap-2.5">
          {keypad.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigit(num)}
              className="h-12 rounded-xl bg-[#19202D] border border-white/[0.07] text-lg font-semibold font-mono-num text-zinc-100 hover:bg-[#222B3B] active:scale-95 transition-all cursor-pointer"
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setDigits('');
              setError(false);
            }}
            className="h-12 rounded-xl bg-[#0B0E14] border border-white/[0.06] text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            C
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-12 rounded-xl bg-[#19202D] border border-white/[0.07] text-lg font-semibold font-mono-num text-zinc-100 hover:bg-[#222B3B] active:scale-95 transition-all cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="h-12 rounded-xl bg-[#0B0E14] border border-white/[0.06] flex items-center justify-center text-zinc-300 hover:text-zinc-100 active:scale-95 transition-all cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

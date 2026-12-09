import { useEffect, useRef } from 'react';
import { Check, Plus } from 'lucide-react';
import type { Language, MonthRecord } from '../types';
import { calcMonthSummary } from '../utils/calculations';
import { COPY, getMonthLabel } from '../utils/i18n';

interface MonthTabsProps {
  months: MonthRecord[];
  selectedMonthId: string;
  onSelectMonth: (monthId: string) => void;
  lang: Language;
  isAdmin: boolean;
  onOpenNewMonth: () => void;
}

export function MonthTabs({
  months,
  selectedMonthId,
  onSelectMonth,
  lang,
  isAdmin,
  onOpenNewMonth,
}: MonthTabsProps) {
  const t = COPY[lang];
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [selectedMonthId]);

  return (
    <div className="border-b border-white/[0.06] bg-[#0B0E14]">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2 sm:py-2.5">
        <div
          className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-0.5"
          role="tablist"
          aria-label="Months"
        >
          {months.map((month) => {
            const isSelected = month.monthId === selectedMonthId;
            const summary = calcMonthSummary(month);
            const isFullySettled =
              summary.totalPending === 0 && summary.outgoingPaidCount === 4;

            return (
              <button
                key={month.monthId}
                ref={isSelected ? activeRef : null}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectMonth(month.monthId)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                  isSelected
                    ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-semibold shadow-sm shadow-emerald-950/50'
                    : 'bg-[#131822] text-zinc-300 border-white/[0.07] hover:bg-[#19202D] hover:text-zinc-100'
                }`}
              >
                <span>{getMonthLabel(month, lang)}</span>
                {isFullySettled && (
                  <Check
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-zinc-950' : 'text-emerald-400'
                    }`}
                    strokeWidth={2.5}
                  />
                )}
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenNewMonth}
              className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-emerald-500/10 text-emerald-300 border border-dashed border-emerald-500/40 hover:bg-emerald-500/20 hover:border-emerald-400/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{t.newMonth}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

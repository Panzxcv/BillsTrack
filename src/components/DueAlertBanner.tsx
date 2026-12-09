import { AlertTriangle, Clock, X } from 'lucide-react';
import type { Language, ReminderItem } from '../types';
import { COPY } from '../utils/i18n';

interface DueAlertBannerProps {
  lang: Language;
  overdueCount: number;
  dueSoonCount: number;
  mostUrgentItem: ReminderItem | null;
  onViewReminders: () => void;
  onJumpToUrgentMonth: (monthId: string) => void;
  onDismiss: () => void;
}

export function DueAlertBanner({
  lang,
  overdueCount,
  dueSoonCount,
  mostUrgentItem,
  onViewReminders,
  onJumpToUrgentMonth,
  onDismiss,
}: DueAlertBannerProps) {
  if (overdueCount === 0 && dueSoonCount === 0) return null;

  const t = COPY[lang];
  const hasOverdue = overdueCount > 0;

  const summaryText =
    overdueCount > 0 && dueSoonCount > 0
      ? t.alertBannerOverdueAndSoon(overdueCount, dueSoonCount)
      : overdueCount > 0
      ? t.alertBannerOverdueOnly(overdueCount)
      : t.alertBannerSoonOnly(dueSoonCount);

  return (
    <div
      role="alert"
      className={`rounded-2xl border px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 ${
        hasOverdue
          ? 'bg-rose-500/[0.09] border-rose-500/35 text-rose-100'
          : 'bg-amber-500/[0.09] border-amber-500/35 text-amber-100'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
        {hasOverdue ? (
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
        ) : (
          <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-semibold leading-snug">{summaryText}</p>
          {mostUrgentItem && (
            <button
              type="button"
              onClick={() => onJumpToUrgentMonth(mostUrgentItem.monthId)}
              className={`max-w-full truncate block text-left text-[11px] underline decoration-dotted underline-offset-2 mt-0.5 cursor-pointer ${
                hasOverdue
                  ? 'text-rose-200/85 hover:text-rose-100'
                  : 'text-amber-200/85 hover:text-amber-100'
              }`}
            >
              {lang === 'th' ? mostUrgentItem.titleTH : mostUrgentItem.titleEN} ·{' '}
              {lang === 'th' ? mostUrgentItem.monthLabelTH : mostUrgentItem.monthLabelEN}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
        <button
          type="button"
          onClick={onViewReminders}
          className={`min-h-[32px] sm:min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            hasOverdue
              ? 'bg-rose-500/20 border border-rose-400/40 text-rose-100 hover:bg-rose-500/30'
              : 'bg-amber-500/20 border border-amber-400/40 text-amber-100 hover:bg-amber-500/30'
          }`}
        >
          {t.viewReminders}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t.dismiss}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

import { AlertTriangle, Calendar, CheckCircle2, Clock } from 'lucide-react';
import type { DueStatusResult, Language } from '../types';
import { formatShortDueDate } from '../utils/dueDates';
import { COPY } from '../utils/i18n';

interface DueStatusBadgeProps {
  status: DueStatusResult;
  dueDate?: string;
  lang: Language;
  compact?: boolean;
}

export function DueStatusBadge({
  status,
  dueDate,
  lang,
  compact = false,
}: DueStatusBadgeProps) {
  const t = COPY[lang];
  const sizeClass = compact
    ? 'px-1.5 py-0.5 text-[11px]'
    : 'px-2 py-0.5 text-[11px] sm:text-xs';

  if (status.kind === 'paid') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md bg-emerald-500/12 border border-emerald-500/30 font-medium text-emerald-300 whitespace-nowrap shrink-0 max-w-full ${sizeClass}`}
      >
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        <span className="truncate">{t.paid}</span>
      </span>
    );
  }

  if (status.kind === 'overdue' && status.daysDiff !== null) {
    const overdueDays = Math.abs(status.daysDiff);
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md bg-rose-500/15 border border-rose-500/40 font-semibold text-rose-300 whitespace-nowrap shrink-0 max-w-full tabular-nums ${sizeClass}`}
      >
        <AlertTriangle className="w-3 h-3 shrink-0" />
        <span className="truncate">{t.overdueBy(overdueDays)}</span>
      </span>
    );
  }

  if (status.kind === 'due_soon' && status.daysDiff !== null) {
    const label =
      status.daysDiff === 0 ? t.dueToday : t.dueInDays(status.daysDiff);
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/35 font-semibold text-amber-300 whitespace-nowrap shrink-0 max-w-full tabular-nums ${sizeClass}`}
      >
        <Clock className="w-3 h-3 shrink-0" />
        <span className="truncate">{label}</span>
      </span>
    );
  }

  if (status.kind === 'upcoming' && dueDate) {
    const formatted = formatShortDueDate(dueDate, lang);
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md bg-slate-800/80 border border-white/[0.08] font-medium text-slate-300 whitespace-nowrap shrink-0 max-w-full tabular-nums ${sizeClass}`}
      >
        <Calendar className="w-3 h-3 shrink-0 text-slate-400" />
        <span className="truncate">{t.dueOnDate(formatted)}</span>
      </span>
    );
  }

  return null;
}

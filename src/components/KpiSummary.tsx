import type { Language } from '../types';
import type { MonthSummary } from '../utils/calculations';
import { COPY, formatBaht } from '../utils/i18n';

interface KpiSummaryProps {
  summary: MonthSummary;
  cumulativeSurplus: number;
  lang: Language;
}

export function KpiSummary({ summary, cumulativeSurplus, lang }: KpiSummaryProps) {
  const t = COPY[lang];

  const surplusColor =
    summary.monthlySurplus > 0
      ? 'text-emerald-400'
      : summary.monthlySurplus < 0
      ? 'text-rose-400'
      : 'text-zinc-200';

  const cumulativeColor =
    cumulativeSurplus > 0
      ? 'text-emerald-400'
      : cumulativeSurplus < 0
      ? 'text-rose-400'
      : 'text-zinc-200';

  return (
    <section
      aria-label="Monthly Financial Summary"
      className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4"
    >
      {/* 1. Total Monthly Expense */}
      <div className="rounded-2xl bg-[#131822] border border-white/[0.08] p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <span className="text-[11px] sm:text-xs font-medium text-zinc-400 truncate">
            {t.kpiExpenseTitle}
          </span>
          <span className="text-[11px] sm:text-xs text-zinc-500 font-mono-num tabular-nums shrink-0">
            {summary.outgoingPaidCount}/4
          </span>
        </div>
        <div className="min-w-0">
          <div className="text-lg sm:text-2xl font-semibold text-zinc-50 font-mono-num tabular-nums tracking-tight truncate">
            {formatBaht(summary.outgoingTotal)}
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-zinc-400 truncate">
            {t.kpiExpenseSub(summary.outgoingPaidCount, 4)}
          </p>
        </div>
      </div>

      {/* 2. Collected vs. Pending */}
      <div className="rounded-2xl bg-[#131822] border border-white/[0.08] p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <span className="text-[11px] sm:text-xs font-medium text-zinc-400 truncate">
            {t.kpiCollectedTitle}
          </span>
          <span className="text-[11px] sm:text-xs font-mono-num tabular-nums text-emerald-400 font-medium shrink-0">
            {summary.collectionPercent}%
          </span>
        </div>

        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 min-w-0">
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] text-zinc-500 truncate">
                {t.kpiCollectedLabel}
              </div>
              <div className="text-base sm:text-xl font-semibold text-emerald-400 font-mono-num tabular-nums tracking-tight truncate">
                {formatBaht(summary.totalCollected)}
              </div>
            </div>
            <div className="text-right min-w-0 ml-auto">
              <div className="text-[10px] sm:text-[11px] text-zinc-500 truncate">
                {t.kpiPendingLabel}
              </div>
              <div
                className={`text-sm sm:text-lg font-semibold font-mono-num tabular-nums tracking-tight truncate ${
                  summary.totalPending > 0 ? 'text-amber-400' : 'text-zinc-500'
                }`}
              >
                {formatBaht(summary.totalPending)}
              </div>
            </div>
          </div>

          {/* Collection progress bar */}
          <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${summary.collectionPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3. Monthly Surplus & Cumulative Pool */}
      <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[#131822] border border-white/[0.08] p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 min-w-0">
          <span className="text-[11px] sm:text-xs font-medium text-zinc-400 truncate">
            {t.kpiSurplusTitle}
          </span>
          {summary.totalPending > 0 && (
            <span className="text-[10px] sm:text-[11px] text-zinc-500 font-mono-num tabular-nums truncate">
              {t.kpiSurplusHint(
                formatBaht(summary.projectedRoundingSurplus, { signed: true })
              )}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-0.5 min-w-0">
          <div className="min-w-0">
            <div className="text-[10px] sm:text-[11px] text-zinc-500 truncate">
              {t.kpiSurplusThisMonth}
            </div>
            <div
              className={`text-lg sm:text-xl font-semibold font-mono-num tabular-nums tracking-tight truncate ${surplusColor}`}
            >
              {formatBaht(summary.monthlySurplus, { signed: true })}
            </div>
          </div>
          <div className="border-l border-white/[0.07] pl-3 min-w-0">
            <div className="text-[10px] sm:text-[11px] text-zinc-500 truncate">
              {t.kpiSurplusAllTime}
            </div>
            <div
              className={`text-lg sm:text-xl font-semibold font-mono-num tabular-nums tracking-tight truncate ${cumulativeColor}`}
            >
              {formatBaht(cumulativeSurplus, { signed: true })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

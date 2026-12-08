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
      className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4"
    >
      {/* 1. Total Monthly Expense */}
      <div className="rounded-2xl bg-[#131822] border border-white/[0.08] p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-400">{t.kpiExpenseTitle}</span>
          <span className="text-xs text-zinc-500 font-mono-num">
            {summary.outgoingPaidCount}/4
          </span>
        </div>
        <div>
          <div className="text-2xl sm:text-[26px] font-semibold text-zinc-50 font-mono-num tracking-tight">
            {formatBaht(summary.outgoingTotal)}
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
            {t.kpiExpenseSub(summary.outgoingPaidCount, 4)}
          </p>
        </div>
      </div>

      {/* 2. Collected vs. Pending */}
      <div className="rounded-2xl bg-[#131822] border border-white/[0.08] p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-400">{t.kpiCollectedTitle}</span>
          <span className="text-xs font-mono-num text-emerald-400 font-medium">
            {summary.collectionPercent}%
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-[11px] text-zinc-500">{t.kpiCollectedLabel}</div>
              <div className="text-xl sm:text-2xl font-semibold text-emerald-400 font-mono-num tracking-tight">
                {formatBaht(summary.totalCollected)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-zinc-500">{t.kpiPendingLabel}</div>
              <div
                className={`text-lg sm:text-xl font-semibold font-mono-num tracking-tight ${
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
      <div className="rounded-2xl bg-[#131822] border border-white/[0.08] p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-400">{t.kpiSurplusTitle}</span>
          {summary.totalPending > 0 && (
            <span className="text-[11px] text-zinc-500 font-mono-num">
              {t.kpiSurplusHint(
                formatBaht(summary.projectedRoundingSurplus, { signed: true })
              )}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-0.5">
          <div>
            <div className="text-[11px] text-zinc-500">{t.kpiSurplusThisMonth}</div>
            <div
              className={`text-xl sm:text-2xl font-semibold font-mono-num tracking-tight ${surplusColor}`}
            >
              {formatBaht(summary.monthlySurplus, { signed: true })}
            </div>
          </div>
          <div className="border-l border-white/[0.07] pl-3">
            <div className="text-[11px] text-zinc-500">{t.kpiSurplusAllTime}</div>
            <div
              className={`text-xl sm:text-2xl font-semibold font-mono-num tracking-tight ${cumulativeColor}`}
            >
              {formatBaht(cumulativeSurplus, { signed: true })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

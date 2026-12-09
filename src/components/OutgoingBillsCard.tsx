import { useEffect, useState } from 'react';
import { Calendar, CalendarClock, Check, Trash2 } from 'lucide-react';
import type {
  BillKey,
  Language,
  MonthRecord,
  RoommateProfile,
  UtilityBillKey,
} from '../types';
import { BILL_CATEGORY_STYLES } from '../utils/accentColors';
import {
  BILL_KEYS,
  calcDefaultUtilityShare,
  calcMonthSummary,
  getUtilitySplittingCount,
} from '../utils/calculations';
import {
  buildDateForNextMonth,
  evaluateDueStatus,
  formatShortDueDate,
} from '../utils/dueDates';
import { COPY, formatBaht, getMonthLabel } from '../utils/i18n';
import { BillCategoryIcon } from './BillCategoryIcon';
import { DueStatusBadge } from './DueStatusBadge';
import { EditableAmount } from './EditableAmount';

interface OutgoingBillsCardProps {
  month: MonthRecord;
  roommates: RoommateProfile[];
  lang: Language;
  isAdmin: boolean;
  canDeleteMonth: boolean;
  onToggleOutgoingPaid: (billKey: BillKey) => void;
  onUpdateOutgoingAmount: (billKey: BillKey, amount: number) => void;
  onUpdateOutgoingDueDate: (billKey: BillKey, dueDate: string) => void;
  onSetAllOutgoingFifthNextMonth: () => void;
  onDeleteMonth: () => void;
}

export function OutgoingBillsCard({
  month,
  roommates,
  lang,
  isAdmin,
  canDeleteMonth,
  onToggleOutgoingPaid,
  onUpdateOutgoingAmount,
  onUpdateOutgoingDueDate,
  onSetAllOutgoingFifthNextMonth,
  onDeleteMonth,
}: OutgoingBillsCardProps) {
  const t = COPY[lang];
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
  }, [month.monthId]);

  const summary = calcMonthSummary(month);
  const splittingCount = getUtilitySplittingCount(month.members, roommates);
  const monthLabel = getMonthLabel(month, lang);
  const fifthNextMonthIso = buildDateForNextMonth(month.monthId, 5);
  const fifthNextMonthFormatted = formatShortDueDate(fifthNextMonthIso, lang, true);

  const hasOverdueOutgoing = BILL_KEYS.some((key) => {
    const amount = month.outgoingActual[key] || 0;
    const isPaid = Boolean(month.outgoingPaid[key]);
    if (isPaid || amount <= 0) return false;
    return evaluateDueStatus(month.outgoingDueDates?.[key], false).kind === 'overdue';
  });

  return (
    <section
      aria-label={t.sectionOutgoing}
      className={`rounded-2xl bg-[#131822] border overflow-hidden transition-colors ${
        hasOverdueOutgoing
          ? 'border-rose-500/40 shadow-[0_0_0_1px_rgba(244,63,94,0.16)]'
          : 'border-white/[0.08]'
      }`}
    >
      {/* Header */}
      <div className="p-3.5 sm:p-4 border-b border-white/[0.06] space-y-2">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <h2 className="font-display text-sm sm:text-base font-semibold text-zinc-50 truncate">
            {t.sectionOutgoing}
          </h2>
          <span className="text-xs font-mono-num tabular-nums text-zinc-400 whitespace-nowrap shrink-0">
            {summary.outgoingPaidCount}/4 {t.paid}
          </span>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={onSetAllOutgoingFifthNextMonth}
            title={`${t.setAllOutgoingFifthNextMonth} (${fifthNextMonthIso})`}
            className="w-full inline-flex items-center justify-between gap-2 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:border-emerald-500/40 transition-colors cursor-pointer min-w-0"
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 flex-1">
              <CalendarClock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{t.setAllOutgoingFifthNextMonth}</span>
            </span>
            <span className="text-[11px] font-mono-num tabular-nums text-emerald-300/90 whitespace-nowrap shrink-0">
              {fifthNextMonthFormatted}
            </span>
          </button>
        )}
      </div>

      {/* Outgoing Bill Rows: 1-col mobile, 2-col tablet, 1-col desktop sidebar */}
      <div className="p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-2.5">
        {BILL_KEYS.map((billKey) => {
          const amount = month.outgoingActual[billKey] || 0;
          const isPaid = Boolean(month.outgoingPaid[billKey]);
          const dueDate = month.outgoingDueDates?.[billKey] || '';
          const isUtility = billKey !== 'rent';
          const perPerson = isUtility
            ? calcDefaultUtilityShare(amount, splittingCount)
            : null;
          const dueStatus = evaluateDueStatus(dueDate, isPaid || amount <= 0);
          const isOverdue = !isPaid && amount > 0 && dueStatus.kind === 'overdue';
          const isDueSoon = !isPaid && amount > 0 && dueStatus.kind === 'due_soon';
          const formattedDue = formatShortDueDate(dueDate, lang, true);
          const billStyle = BILL_CATEGORY_STYLES[billKey];

          const amountClass = isPaid
            ? 'text-zinc-400'
            : isOverdue
            ? 'text-rose-400 font-bold'
            : isDueSoon
            ? 'text-amber-300 font-semibold'
            : 'text-zinc-50 font-semibold';

          return (
            <div
              key={billKey}
              className={`rounded-xl border border-l-4 ${billStyle.borderLeftClass} p-3 space-y-2 transition-colors min-w-0 ${
                isOverdue
                  ? 'bg-red-950/20 border-t-rose-500/30 border-r-rose-500/30 border-b-rose-500/30'
                  : 'bg-[#0B0E14]/70 border-t-white/[0.06] border-r-white/[0.06] border-b-white/[0.06]'
              }`}
            >
              {/* Primary Row: Checkbox + Category Icon + Bill Name + Amount */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => onToggleOutgoingPaid(billKey)}
                    aria-label={`${t.bills[billKey]} ${isPaid ? t.paid : t.unpaid}`}
                    className={`inline-flex items-center justify-center w-6 h-6 rounded-md border transition-colors shrink-0 ${
                      isPaid
                        ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                        : 'bg-[#0B0E14] border-white/[0.16] text-transparent'
                    } ${
                      isAdmin
                        ? 'cursor-pointer hover:border-emerald-400/70'
                        : 'cursor-default opacity-80'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </button>

                  <div
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                      isPaid
                        ? 'bg-zinc-800/70 border-white/[0.08] text-zinc-500'
                        : billStyle.iconBoxClass
                    }`}
                    aria-hidden="true"
                  >
                    <BillCategoryIcon billKey={billKey} className="w-3.5 h-3.5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`text-sm font-medium truncate ${
                          isPaid
                            ? 'text-zinc-400 line-through decoration-zinc-600'
                            : 'text-zinc-100'
                        }`}
                      >
                        {t.bills[billKey]}
                      </span>
                    </div>
                    {isUtility && perPerson !== null && (
                      <div className="text-[11px] text-zinc-500 font-mono-num tabular-nums truncate mt-0.5">
                        {t.perPersonHint(splittingCount, formatBaht(perPerson))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  <EditableAmount
                    value={amount}
                    isAdmin={isAdmin}
                    onChange={(nextVal) =>
                      onUpdateOutgoingAmount(billKey as BillKey | UtilityBillKey, nextVal)
                    }
                    ariaLabel={`${t.sectionOutgoing} ${t.bills[billKey]}`}
                    className={`text-sm tabular-nums ${amountClass}`}
                  />
                </div>
              </div>

              {/* Secondary Row: Status Badge + Due Date Input (Admin) or Formatted Date */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 min-w-0">
                <div className="min-w-0 max-w-full">
                  {dueStatus.kind !== 'none' ? (
                    <DueStatusBadge
                      status={dueStatus}
                      dueDate={dueDate}
                      lang={lang}
                      compact
                    />
                  ) : (
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        isPaid ? 'text-emerald-400/90' : 'text-amber-400/80'
                      }`}
                    >
                      {isPaid ? t.paid : t.unpaid}
                    </span>
                  )}
                </div>

                {isAdmin ? (
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 min-w-0 max-w-full">
                    <Calendar className="w-3 h-3 text-zinc-500 shrink-0" />
                    <span className="sr-only">
                      {t.dueDateLabel} {t.bills[billKey]}
                    </span>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => onUpdateOutgoingDueDate(billKey, e.target.value)}
                      aria-label={`${t.dueDateLabel} ${t.bills[billKey]}`}
                      className="h-7 max-w-full min-w-0 rounded-md bg-[#131822] border border-white/[0.1] px-2 text-[11px] font-mono-num tabular-nums text-zinc-200 focus:outline-none focus:border-emerald-500/60 [color-scheme:dark]"
                    />
                  </label>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400 font-mono-num tabular-nums whitespace-nowrap shrink-0">
                    <Calendar className="w-3 h-3 text-zinc-500 shrink-0" />
                    <span>{formattedDue || t.noDueDate}</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Totals */}
      <div className="p-3.5 sm:p-4 bg-white/[0.02] border-t border-white/[0.06] space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 min-w-0">
          <span className="text-xs font-medium text-zinc-400 truncate">
            {t.outgoingTotal}
          </span>
          <span className="text-base sm:text-lg font-semibold text-zinc-50 font-mono-num tabular-nums shrink-0">
            {formatBaht(summary.outgoingTotal)}
          </span>
        </div>
        <div className="text-xs text-zinc-500 font-mono-num tabular-nums">
          {t.outgoingPaidProgress(
            formatBaht(summary.outgoingPaidTotal),
            formatBaht(summary.outgoingTotal)
          )}
        </div>

        {/* Admin Delete Month Action */}
        {isAdmin && canDeleteMonth && (
          <div className="pt-3 mt-2 border-t border-white/[0.06]">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer py-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.deleteMonth}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                <span className="text-xs text-rose-200">
                  {t.deleteMonthConfirm(monthLabel)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1 text-xs rounded-lg bg-zinc-800 text-zinc-300 hover:text-zinc-100 cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete(false);
                      onDeleteMonth();
                    }}
                    className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-rose-500 text-white hover:bg-rose-400 cursor-pointer"
                  >
                    {t.confirm}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

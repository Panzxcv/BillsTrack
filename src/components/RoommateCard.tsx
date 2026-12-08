import { useState } from 'react';
import {
  Calendar,
  Check,
  CheckCheck,
  Circle,
  Clock,
  Copy,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  BillKey,
  Language,
  MemberRecord,
  MonthRecord,
  RoommateProfile,
  UtilityBillKey,
} from '../types';
import {
  BILL_CATEGORY_STYLES,
  getRoommateColorToken,
  getRoommateInitial,
} from '../utils/accentColors';
import {
  BILL_KEYS,
  calcDefaultUtilityShare,
  calcMemberSummary,
  getUtilitySplittingCount,
  isUtilitySplittingMember,
} from '../utils/calculations';
import { evaluateDueStatus, formatShortDueDate } from '../utils/dueDates';
import {
  buildLineSummaryMessage,
  COPY,
  formatBaht,
  getMemberDisplayName,
} from '../utils/i18n';
import { BillCategoryIcon } from './BillCategoryIcon';
import { DueStatusBadge } from './DueStatusBadge';
import { EditableAmount } from './EditableAmount';

interface RoommateCardProps {
  month: MonthRecord;
  memberId: string;
  member: MemberRecord;
  roommates: RoommateProfile[];
  lang: Language;
  isAdmin: boolean;
  canRemoveFromMonth: boolean;
  onTogglePaid: (memberId: string, billKey: BillKey) => void;
  onUpdateAmount: (memberId: string, field: BillKey | 'offering', value: number) => void;
  onUpdateDueDate: (memberId: string, dueDate: string) => void;
  onMarkAllPaid: (memberId: string, markPaid: boolean) => void;
  onRemoveMember?: (memberId: string) => void;
  onNotify: (message: string) => void;
}

export function RoommateCard({
  month,
  memberId,
  member,
  roommates,
  lang,
  isAdmin,
  canRemoveFromMonth,
  onTogglePaid,
  onUpdateAmount,
  onUpdateDueDate,
  onMarkAllPaid,
  onRemoveMember,
  onNotify,
}: RoommateCardProps) {
  const t = COPY[lang];
  const [justCopied, setJustCopied] = useState(false);

  const displayName = getMemberDisplayName(memberId, lang, roommates);
  const summary = calcMemberSummary(member);
  const isRentOnlyMember = !isUtilitySplittingMember(memberId, roommates);
  const splittingCount = getUtilitySplittingCount(month.members, roommates);
  const dueDate = member.dueDate || '';
  const dueStatus = evaluateDueStatus(dueDate, summary.status === 'paid');
  const isOverdueCard = summary.status !== 'paid' && dueStatus.kind === 'overdue';
  const isDueSoonCard = summary.status !== 'paid' && dueStatus.kind === 'due_soon';
  const formattedDue = formatShortDueDate(dueDate, lang, true);
  const roommateColor = getRoommateColorToken(memberId, roommates);

  const handleCopyLine = async () => {
    const message = buildLineSummaryMessage(month, memberId, member, lang, roommates);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(message);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = message;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setJustCopied(true);
      onNotify(t.copiedLine(displayName));
      window.setTimeout(() => setJustCopied(false), 1800);
    } catch {
      onNotify(t.copiedLine(displayName));
    }
  };

  const totalAmountColorClass = isOverdueCard
    ? 'text-rose-400'
    : isDueSoonCard
    ? 'text-amber-300'
    : 'text-zinc-50';

  return (
    <article
      className={`rounded-2xl border border-l-4 ${roommateColor.borderLeftClass} flex flex-col justify-between overflow-hidden transition-colors ${
        isOverdueCard
          ? 'bg-[#131822] border-t-rose-500/40 border-r-rose-500/40 border-b-rose-500/40 shadow-[0_0_0_1px_rgba(244,63,94,0.18)]'
          : isDueSoonCard
          ? 'bg-[#131822] border-t-amber-500/35 border-r-amber-500/35 border-b-amber-500/35'
          : 'bg-[#131822] border-t-white/[0.08] border-r-white/[0.08] border-b-white/[0.08]'
      }`}
    >
      {/* Card Header */}
      <div
        className={`px-4 sm:px-5 pt-4 pb-3 border-b flex items-center justify-between gap-2 ${
          isOverdueCard
            ? 'border-rose-500/20 bg-red-950/20'
            : 'border-white/[0.06]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg border text-xs font-bold flex items-center justify-center shrink-0 ${roommateColor.avatarClass}`}
            aria-hidden="true"
          >
            {getRoommateInitial(displayName)}
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="font-display text-base font-semibold text-zinc-50 truncate">
              {displayName}
            </h3>
            {isRentOnlyMember && (
              <span
                className={`px-1.5 py-0.5 rounded-md border text-[10px] font-medium whitespace-nowrap ${roommateColor.pillClass}`}
              >
                {t.rentOnlyTag}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {dueStatus.kind !== 'none' ? (
            <span className={isOverdueCard ? 'motion-safe:animate-pulse' : ''}>
              <DueStatusBadge status={dueStatus} dueDate={dueDate} lang={lang} />
            </span>
          ) : summary.status === 'partial' ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap text-amber-400">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{t.partial}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap text-zinc-400">
              <Circle className="w-3.5 h-3.5 shrink-0" />
              <span>{t.unpaid}</span>
            </span>
          )}

          {isAdmin && canRemoveFromMonth && onRemoveMember && (
            <button
              type="button"
              onClick={() => onRemoveMember(memberId)}
              title={t.removeFromMonth}
              aria-label={t.removeFromMonth}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Due Date Row */}
      <div
        className={`px-4 sm:px-5 py-2.5 border-b border-white/[0.05] flex flex-wrap items-center justify-between gap-2 ${
          isOverdueCard ? 'bg-red-950/15' : 'bg-white/[0.015]'
        }`}
      >
        <div className="flex items-center gap-1.5 text-xs text-zinc-400">
          <Calendar className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <span>{t.dueDateLabel}</span>
          {summary.status === 'partial' && dueStatus.kind !== 'none' && (
            <span className="text-amber-400/90 font-medium">· {t.partial}</span>
          )}
        </div>

        {isAdmin ? (
          <input
            type="date"
            value={dueDate}
            onChange={(e) => onUpdateDueDate(memberId, e.target.value)}
            aria-label={`${displayName} ${t.dueDateLabel}`}
            className="h-8 rounded-lg bg-[#0B0E14] border border-white/[0.1] px-2 text-xs font-mono-num text-zinc-200 focus:outline-none focus:border-emerald-500/60 [color-scheme:dark]"
          />
        ) : (
          <span className="text-xs font-mono-num text-zinc-300">
            {formattedDue || t.noDueDate}
          </span>
        )}
      </div>

      {/* Bill Line Items */}
      <div className="px-4 sm:px-5 py-2 divide-y divide-white/[0.05]">
        {BILL_KEYS.map((billKey) => {
          const amount = member[billKey] || 0;
          const isPaid = Boolean(member.paid[billKey]);
          const isZeroUtility = billKey !== 'rent' && amount === 0;
          const billStyle = BILL_CATEGORY_STYLES[billKey];

          // Check if utility differs from auto-split ceiling value
          const isUtility = billKey !== 'rent';
          const expectedAutoShare =
            isUtility && !isRentOnlyMember
              ? calcDefaultUtilityShare(
                  month.outgoingActual[billKey as UtilityBillKey],
                  splittingCount
                )
              : null;
          const isOverridden =
            expectedAutoShare !== null &&
            expectedAutoShare > 0 &&
            amount !== expectedAutoShare;

          return (
            <div
              key={billKey}
              className={`min-h-[44px] py-2 flex items-center justify-between gap-3 ${
                isZeroUtility && !isAdmin ? 'opacity-45' : ''
              }`}
            >
              {/* Left: Paid Checkbox + Bill Category Icon + Label */}
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  disabled={!isAdmin || (isZeroUtility && !isPaid)}
                  onClick={() => onTogglePaid(memberId, billKey)}
                  aria-label={`${displayName} ${t.bills[billKey]} ${
                    isPaid ? t.paid : t.unpaid
                  }`}
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-md border transition-colors shrink-0 ${
                    isPaid
                      ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                      : 'bg-[#0B0E14] border-white/[0.16] text-transparent'
                  } ${
                    isAdmin && !(isZeroUtility && !isPaid)
                      ? 'cursor-pointer hover:border-emerald-400/70'
                      : 'cursor-default opacity-80'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={3} />
                </button>

                <BillCategoryIcon
                  billKey={billKey}
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isPaid && amount > 0 ? 'text-zinc-500' : billStyle.iconTextClass
                  }`}
                />

                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`text-sm truncate ${
                      isPaid && amount > 0
                        ? 'text-zinc-400 line-through decoration-zinc-600'
                        : 'text-zinc-200'
                    }`}
                  >
                    {t.bills[billKey]}
                  </span>

                  {isOverridden && (
                    <span className="text-[11px] text-sky-400/90 whitespace-nowrap">
                      · {t.overrideHint}
                    </span>
                  )}
                </div>
              </div>

              {/* Right: Reset override (Admin) + Editable Baht */}
              <div className="flex items-center gap-1.5 shrink-0">
                {isAdmin && isOverridden && expectedAutoShare !== null && (
                  <button
                    type="button"
                    onClick={() => onUpdateAmount(memberId, billKey, expectedAutoShare)}
                    title={`${t.resetAuto} (${formatBaht(expectedAutoShare)})`}
                    aria-label={t.resetAuto}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-md text-sky-400/80 hover:text-sky-300 hover:bg-sky-500/10 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}

                <EditableAmount
                  value={amount}
                  isAdmin={isAdmin}
                  onChange={(nextVal) => onUpdateAmount(memberId, billKey, nextVal)}
                  ariaLabel={`${displayName} ${t.bills[billKey]}`}
                  className={`text-sm font-medium ${
                    isPaid && amount > 0
                      ? 'text-zinc-400'
                      : amount === 0
                      ? 'text-zinc-500'
                      : 'text-zinc-100'
                  }`}
                />
              </div>
            </div>
          );
        })}

        {/* Offering Deduction Row (always visible if > 0, or always editable in Admin mode) */}
        {(member.offering > 0 || isAdmin) && (
          <div className="min-h-[44px] py-2 flex items-center justify-between gap-3">
            <span className="text-sm text-sky-300/90 pl-8 truncate">{t.offering}</span>
            <EditableAmount
              value={member.offering || 0}
              isAdmin={isAdmin}
              prefix={member.offering > 0 ? '-' : ''}
              onChange={(nextVal) => onUpdateAmount(memberId, 'offering', nextVal)}
              ariaLabel={`${displayName} ${t.offering}`}
              className={`text-sm font-medium ${
                member.offering > 0 ? 'text-sky-300' : 'text-zinc-500'
              }`}
            />
          </div>
        )}
      </div>

      {/* Totals & Action Footer */}
      <div
        className={`px-4 sm:px-5 pt-3 pb-4 border-t border-white/[0.06] space-y-3 ${
          isOverdueCard ? 'bg-red-950/15' : 'bg-white/[0.02]'
        }`}
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-zinc-400">{t.netTotal}</span>
          <span className={`text-lg font-semibold font-mono-num ${totalAmountColorClass}`}>
            {formatBaht(summary.netTotal)}
          </span>
        </div>

        {summary.status === 'partial' && (
          <div className="flex items-baseline justify-between gap-2 -mt-1.5">
            <span
              className={`text-xs font-medium ${
                isOverdueCard ? 'text-rose-400' : 'text-amber-400/90'
              }`}
            >
              {t.remainingDue}
            </span>
            <span
              className={`text-sm font-semibold font-mono-num ${
                isOverdueCard ? 'text-rose-400' : 'text-amber-400'
              }`}
            >
              {formatBaht(summary.pending)}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleCopyLine}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer border ${
              justCopied
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-[#19202D] border-white/[0.1] text-zinc-100 hover:bg-[#222B3B] hover:border-white/[0.18]'
            }`}
          >
            {justCopied ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{t.paid === 'จ่ายแล้ว' ? 'คัดลอกแล้ว' : 'Copied'}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span>{t.copyLine}</span>
              </>
            )}
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onMarkAllPaid(memberId, summary.status !== 'paid')}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                summary.status === 'paid'
                  ? 'bg-zinc-800/70 border-white/[0.08] text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800'
                  : 'bg-emerald-500 text-zinc-950 border-emerald-400 hover:bg-emerald-400'
              }`}
            >
              <CheckCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{summary.status === 'paid' ? t.unmarkAll : t.markAllPaid}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

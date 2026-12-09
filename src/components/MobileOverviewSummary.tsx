import {
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Receipt,
  Users,
} from 'lucide-react';
import type { Language, MonthRecord, RoommateProfile } from '../types';
import {
  getRoommateColorToken,
  getRoommateInitial,
} from '../utils/accentColors';
import { calcMemberSummary, calcMonthSummary } from '../utils/calculations';
import { evaluateDueStatus } from '../utils/dueDates';
import { COPY, formatBaht, getMemberDisplayName } from '../utils/i18n';
import { DueStatusBadge } from './DueStatusBadge';

interface MobileOverviewSummaryProps {
  month: MonthRecord;
  orderedMemberIds: string[];
  roommates: RoommateProfile[];
  lang: Language;
  onJumpToRoommates: () => void;
  onJumpToBills: () => void;
  onDownloadMonthIcs: () => void;
}

export function MobileOverviewSummary({
  month,
  orderedMemberIds,
  roommates,
  lang,
  onJumpToRoommates,
  onJumpToBills,
  onDownloadMonthIcs,
}: MobileOverviewSummaryProps) {
  const t = COPY[lang];
  const monthSummary = calcMonthSummary(month);

  const pendingMembers = orderedMemberIds
    .map((memberId) => {
      const record = month.members[memberId];
      if (!record) return null;
      const summary = calcMemberSummary(record);
      if (summary.pending <= 0 || summary.status === 'paid') return null;
      const dueStatus = evaluateDueStatus(record.dueDate, false);
      return {
        memberId,
        displayName: getMemberDisplayName(memberId, lang, roommates),
        colorToken: getRoommateColorToken(memberId, roommates),
        pending: summary.pending,
        dueDate: record.dueDate,
        dueStatus,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => {
      const aDiff = a.dueStatus.daysDiff ?? 999;
      const bDiff = b.dueStatus.daysDiff ?? 999;
      if (aDiff !== bDiff) return aDiff - bDiff;
      return b.pending - a.pending;
    });

  const unpaidBillsCount = 4 - monthSummary.outgoingPaidCount;
  const unpaidBillsTotal = Math.max(
    0,
    monthSummary.outgoingTotal - monthSummary.outgoingPaidTotal
  );

  return (
    <div className="lg:hidden space-y-3">
      {/* Who Still Owes Money */}
      <section className="rounded-2xl bg-[#131822] border border-white/[0.08] overflow-hidden">
        <div className="p-3.5 border-b border-white/[0.06] flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-violet-400 shrink-0" />
            <h2 className="font-display text-sm font-semibold text-zinc-100 truncate">
              {t.whoStillOwesTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onJumpToRoommates}
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.viewAllRoommates}</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>

        <div className="p-3.5 space-y-2">
          {pendingMembers.length === 0 ? (
            <div className="flex items-center gap-2.5 py-2 text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.allRoommatesSettled}</span>
            </div>
          ) : (
            pendingMembers.map((item) => {
              const isOverdue = item.dueStatus.kind === 'overdue';
              const isDueSoon = item.dueStatus.kind === 'due_soon';
              return (
                <button
                  key={item.memberId}
                  type="button"
                  onClick={onJumpToRoommates}
                  className={`w-full text-left rounded-xl border border-l-4 ${item.colorToken.borderLeftClass} px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors cursor-pointer min-w-0 ${
                    isOverdue
                      ? 'bg-red-950/20 border-t-rose-500/25 border-r-rose-500/25 border-b-rose-500/25 hover:bg-red-950/30'
                      : 'bg-[#0B0E14] border-t-white/[0.06] border-r-white/[0.06] border-b-white/[0.06] hover:bg-[#19202D]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-7 h-7 rounded-lg border text-xs font-bold flex items-center justify-center shrink-0 ${item.colorToken.avatarClass}`}
                      aria-hidden="true"
                    >
                      {getRoommateInitial(item.displayName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="text-xs sm:text-sm font-semibold text-zinc-100 truncate">
                          {item.displayName}
                        </span>
                        {item.dueStatus.kind !== 'none' && (
                          <DueStatusBadge
                            status={item.dueStatus}
                            dueDate={item.dueDate}
                            lang={lang}
                            compact
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-xs sm:text-sm font-mono-num tabular-nums font-semibold ${
                        isOverdue
                          ? 'text-rose-400'
                          : isDueSoon
                          ? 'text-amber-300'
                          : 'text-zinc-100'
                      }`}
                    >
                      {formatBaht(item.pending)}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Outgoing Bills Quick Row + Month Calendar Reminder */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onJumpToBills}
          className="rounded-2xl bg-[#131822] border border-white/[0.08] hover:border-white/[0.16] p-3.5 flex items-center justify-between gap-2.5 transition-colors text-left cursor-pointer min-w-0"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/12 border border-amber-500/30 text-amber-300 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-zinc-100 truncate">
                {t.outgoingStatusLabel}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono-num tabular-nums truncate">
                {monthSummary.outgoingPaidCount}/4 {t.paid}
                {unpaidBillsCount > 0 ? ` · ${formatBaht(unpaidBillsTotal)}` : ''}
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 whitespace-nowrap shrink-0">
            <span>{t.viewAllBills}</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          </span>
        </button>

        <button
          type="button"
          onClick={onDownloadMonthIcs}
          className="rounded-2xl bg-[#131822] border border-white/[0.08] hover:border-sky-500/40 p-3.5 flex items-center justify-between gap-2.5 transition-colors text-left cursor-pointer min-w-0"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-sky-500/12 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0">
              <CalendarPlus className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold text-zinc-100 truncate">
              {t.addMonthCalendarReminder}
            </span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
        </button>
      </div>
    </div>
  );
}

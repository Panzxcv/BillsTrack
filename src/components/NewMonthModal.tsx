import { useEffect, useState } from 'react';
import { CalendarPlus, X } from 'lucide-react';
import {
  EN_MONTH_SHORT,
  FIXED_OUTGOING_RENT,
  formatMonthLabels,
  THAI_MONTH_NAMES,
} from '../data/seedData';
import type {
  DueDateDefaults,
  Language,
  MemberRecord,
  MonthRecord,
  RoommateProfile,
} from '../types';
import { calcDefaultUtilityShare } from '../utils/calculations';
import {
  applyDueDateDefaultsToMonth,
  buildDateForMonth,
  buildDateForNextMonth,
  formatShortDueDate,
} from '../utils/dueDates';
import { COPY, formatBaht } from '../utils/i18n';

interface NewMonthModalProps {
  isOpen: boolean;
  lang: Language;
  existingMonths: MonthRecord[];
  roommates: RoommateProfile[];
  dueDateDefaults: DueDateDefaults;
  onCreate: (newMonth: MonthRecord) => void;
  onClose: () => void;
}

function getSuggestedNextYearMonth(existingMonths: MonthRecord[]): {
  year: number;
  month: number;
} {
  if (existingMonths.length === 0) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }
  const latest = existingMonths[existingMonths.length - 1];
  const [yStr, mStr] = latest.monthId.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 11;
  if (m >= 12) {
    return { year: y + 1, month: 1 };
  }
  return { year: y, month: m + 1 };
}

export function NewMonthModal({
  isOpen,
  lang,
  existingMonths,
  roommates,
  dueDateDefaults,
  onCreate,
  onClose,
}: NewMonthModalProps) {
  const t = COPY[lang];
  const latestMonth =
    existingMonths.length > 0 ? existingMonths[existingMonths.length - 1] : null;

  const [year, setYear] = useState(2026);
  const [monthNum, setMonthNum] = useState(12);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [rentOverrides, setRentOverrides] = useState<Record<string, number>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      const suggested = getSuggestedNextYearMonth(existingMonths);
      setYear(suggested.year);
      setMonthNum(suggested.month);

      const initialSelected = roommates
        .filter((r) =>
          latestMonth ? Boolean(latestMonth.members[r.id]) : r.splitsUtilities
        )
        .map((r) => r.id);

      setSelectedIds(
        initialSelected.length > 0
          ? initialSelected
          : roommates.slice(0, 1).map((r) => r.id)
      );

      const initialRents: Record<string, number> = {};
      for (const r of roommates) {
        initialRents[r.id] = latestMonth?.members[r.id]?.rent ?? r.defaultRent;
      }
      setRentOverrides(initialRents);
      setError('');
    }
  }, [isOpen, existingMonths, latestMonth, roommates]);

  if (!isOpen) return null;

  const labels = formatMonthLabels(year, monthNum);
  const alreadyExists = existingMonths.some((m) => m.monthId === labels.monthId);

  const activeProfiles = roommates.filter((r) => selectedIds.includes(r.id));
  const splittingCount = Math.max(
    1,
    activeProfiles.filter((r) => r.splitsUtilities).length
  );
  const recurringInternet = latestMonth?.outgoingActual.internet ?? 650;
  const internetShare = calcDefaultUtilityShare(recurringInternet, splittingCount);

  const totalOutgoingRent = FIXED_OUTGOING_RENT;

  const toggleMember = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (alreadyExists) {
      setError(t.monthExistsError);
      return;
    }

    const members: Record<string, MemberRecord> = {};
    for (const profile of activeProfiles) {
      members[profile.id] = {
        rent: Math.max(0, Math.round(rentOverrides[profile.id] ?? profile.defaultRent)),
        water: 0,
        electricity: 0,
        internet: profile.splitsUtilities ? internetShare : 0,
        offering: 0,
        paid: { rent: false, water: false, electricity: false, internet: false },
      };
    }

    const nextMonth: MonthRecord = applyDueDateDefaultsToMonth(
      {
        monthId: labels.monthId,
        labelTH: labels.labelTH,
        labelEN: labels.labelEN,
        outgoingActual: {
          rent: totalOutgoingRent,
          water: 0,
          electricity: 0,
          internet: recurringInternet,
        },
        outgoingPaid: {
          rent: false,
          water: false,
          electricity: false,
          internet: false,
        },
        members,
      },
      dueDateDefaults,
      { overwriteExisting: true }
    );

    onCreate(nextMonth);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-month-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[calc(100vw-1.5rem)] sm:max-w-md max-h-[82vh] sm:max-h-[88vh] flex flex-col rounded-2xl bg-[#131822] border border-white/[0.1] shadow-2xl overflow-hidden"
      >
        <div className="px-6 pt-5 pb-4 border-b border-white/[0.08] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CalendarPlus className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="new-month-title"
                className="font-display text-base font-semibold text-zinc-50"
              >
                {t.newMonthTitle}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">{t.newMonthSubtitle}</p>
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

        <div className="px-6 py-4 overflow-y-auto space-y-4">
          {/* Month & Year Picker */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                {t.selectMonth}
              </label>
              <select
                value={monthNum}
                onChange={(e) => {
                  setMonthNum(Number(e.target.value));
                  setError('');
                }}
                className="w-full h-11 rounded-xl bg-[#0B0E14] border border-white/[0.1] px-3 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500/60"
              >
                {THAI_MONTH_NAMES.map((thName, idx) => (
                  <option key={thName} value={idx + 1}>
                    {lang === 'th' ? thName : EN_MONTH_SHORT[idx]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                {t.selectYear}
              </label>
              <input
                type="number"
                min={2024}
                max={2035}
                value={year}
                onChange={(e) => {
                  setYear(Number(e.target.value) || 2026);
                  setError('');
                }}
                className="w-full h-11 rounded-xl bg-[#0B0E14] border border-white/[0.1] px-3 text-sm font-mono-num text-zinc-100 focus:outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          {/* Dynamic Roster Checklist */}
          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.07] p-3.5 space-y-2.5">
            <div className="text-xs font-medium text-zinc-400">
              {t.selectMembersForMonth}
            </div>
            <div className="divide-y divide-white/[0.06]">
              {roommates.map((profile) => {
                const checked = selectedIds.includes(profile.id);
                const rentVal = rentOverrides[profile.id] ?? profile.defaultRent;
                return (
                  <div
                    key={profile.id}
                    className="py-2 flex items-center justify-between gap-2"
                  >
                    <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(profile.id)}
                        className="w-4 h-4 accent-emerald-500 rounded cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm text-zinc-200 truncate">
                          {lang === 'th' ? profile.labelTH : profile.labelEN}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {profile.splitsUtilities
                            ? t.splitsUtilitiesTag
                            : t.rentOnlyTag}
                        </div>
                      </div>
                    </label>

                    <input
                      type="number"
                      min={0}
                      step={100}
                      disabled={!checked}
                      value={rentVal}
                      onChange={(e) =>
                        setRentOverrides((prev) => ({
                          ...prev,
                          [profile.id]: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-24 h-8 rounded-lg bg-[#131822] border border-white/[0.1] px-2 text-right text-xs font-mono-num text-zinc-100 disabled:opacity-40 focus:outline-none focus:border-emerald-500/60"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Preview */}
          <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] px-3.5 py-3 space-y-1.5 text-xs">
            <div className="text-zinc-400 font-medium">{t.previewCopied}</div>
            <div className="flex justify-between text-zinc-300">
              <span>{t.bills.rent}</span>
              <span className="font-mono-num">{formatBaht(totalOutgoingRent)}</span>
            </div>
            <div className="flex justify-between text-zinc-300">
              <span>{t.bills.internet}</span>
              <span className="font-mono-num">
                {formatBaht(recurringInternet)} ({formatBaht(internetShare)}/ea)
              </span>
            </div>
            <div className="pt-1.5 mt-1.5 border-t border-white/[0.06] text-[11px] text-zinc-400">
              {t.previewDueDates(
                formatShortDueDate(
                  buildDateForMonth(labels.monthId, dueDateDefaults.roommateDay),
                  lang,
                  true
                ),
                formatShortDueDate(
                  buildDateForNextMonth(
                    labels.monthId,
                    dueDateDefaults.outgoingDays.rent
                  ),
                  lang,
                  true
                )
              )}
            </div>
          </div>

          {(error || alreadyExists) && (
            <p className="text-xs text-rose-400 font-medium">
              {error || t.monthExistsError}
            </p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-white/[0.08] flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-xl bg-[#19202D] border border-white/[0.08] text-sm font-medium text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={alreadyExists}
            className="flex-1 h-11 rounded-xl bg-emerald-500 text-zinc-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {t.createMonth}
          </button>
        </div>
      </form>
    </div>
  );
}

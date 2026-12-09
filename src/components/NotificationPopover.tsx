import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Receipt,
  Users,
  X,
} from 'lucide-react';
import type {
  BrowserReminderPrefs,
  Language,
  ReminderItem,
  RoommateProfile,
} from '../types';
import {
  BILL_CATEGORY_STYLES,
  getRoommateColorToken,
  getRoommateInitial,
} from '../utils/accentColors';
import { formatShortDueDate } from '../utils/dueDates';
import { COPY, formatBaht } from '../utils/i18n';
import { BillCategoryIcon } from './BillCategoryIcon';
import { DueStatusBadge } from './DueStatusBadge';

type ReminderFilter = 'all' | 'roommates' | 'bills' | 'overdue';

interface NotificationPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  isAdmin: boolean;
  roommates: RoommateProfile[];
  reminders: ReminderItem[];
  browserPrefs: BrowserReminderPrefs;
  notificationPermission: NotificationPermission | 'unsupported';
  onToggleBrowserReminders: () => void;
  onChangeLeadDays: (days: 1 | 2 | 3) => void;
  onSelectMonth: (monthId: string) => void;
  onQuickMarkPaid: (item: ReminderItem) => void;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
}

export function NotificationPopover({
  isOpen,
  onClose,
  lang,
  isAdmin,
  roommates,
  reminders,
  browserPrefs,
  notificationPermission,
  onToggleBrowserReminders,
  onChangeLeadDays,
  onSelectMonth,
  onQuickMarkPaid,
  anchorRef,
}: NotificationPopoverProps) {
  const t = COPY[lang];
  const panelRef = useRef<HTMLDivElement>(null);
  const [activeFilter, setActiveFilter] = useState<ReminderFilter>('all');
  const [roommatesCollapsed, setRoommatesCollapsed] = useState(false);
  const [billsCollapsed, setBillsCollapsed] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        panelRef.current &&
        !panelRef.current.contains(target) &&
        (!anchorRef.current || !anchorRef.current.contains(target))
      ) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen, onClose, anchorRef]);

  if (!isOpen) return null;

  // Sort helper: most overdue first (lowest daysDiff at top)
  const sortMostOverdueFirst = (list: ReminderItem[]) =>
    [...list].sort((a, b) => {
      if (a.daysDiff !== b.daysDiff) return a.daysDiff - b.daysDiff;
      return a.monthId.localeCompare(b.monthId);
    });

  const allRoommates = sortMostOverdueFirst(
    reminders.filter((r) => r.kind === 'roommate')
  );
  const allBills = sortMostOverdueFirst(
    reminders.filter((r) => r.kind === 'outgoing')
  );
  const allOverdueCount = reminders.filter((r) => r.status === 'overdue').length;

  const filteredRoommates =
    activeFilter === 'bills'
      ? []
      : activeFilter === 'overdue'
      ? allRoommates.filter((r) => r.status === 'overdue')
      : allRoommates;

  const filteredBills =
    activeFilter === 'roommates'
      ? []
      : activeFilter === 'overdue'
      ? allBills.filter((r) => r.status === 'overdue')
      : allBills;

  const hasAnyVisible = filteredRoommates.length > 0 || filteredBills.length > 0;

  const renderReminderRow = (item: ReminderItem) => {
    const title = lang === 'th' ? item.titleTH : item.titleEN;
    const monthLabel = lang === 'th' ? item.monthLabelTH : item.monthLabelEN;
    const isOverdue = item.status === 'overdue';
    const isDueSoon = item.status === 'due_soon';

    const roommateColor =
      item.kind === 'roommate' && item.memberId
        ? getRoommateColorToken(item.memberId, roommates)
        : null;
    const billStyle =
      item.kind === 'outgoing' && item.billKey
        ? BILL_CATEGORY_STYLES[item.billKey]
        : null;

    const leftBorderClass = roommateColor
      ? roommateColor.borderLeftClass
      : billStyle
      ? billStyle.borderLeftClass
      : 'border-l-zinc-500';

    const rowBgClass = isOverdue
      ? 'bg-red-950/20 hover:bg-red-950/35 border-rose-500/20'
      : 'bg-[#0B0E14] hover:bg-[#19202D] border-white/[0.07]';

    const amountColorClass = isOverdue
      ? 'text-rose-400 font-bold'
      : isDueSoon
      ? 'text-amber-300 font-semibold'
      : 'text-zinc-100 font-semibold';

    return (
      <div
        key={item.id}
        onClick={() => {
          onSelectMonth(item.monthId);
          onClose();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectMonth(item.monthId);
            onClose();
          }
        }}
        className={`w-full text-left rounded-xl border border-l-4 ${leftBorderClass} ${rowBgClass} px-3 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-2 min-w-0`}
      >
        {/* Left: Colored Avatar / Bill Category Icon + Title & Metadata */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {roommateColor ? (
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border text-xs font-bold flex items-center justify-center shrink-0 ${roommateColor.avatarClass}`}
              aria-hidden="true"
            >
              {getRoommateInitial(title)}
            </div>
          ) : billStyle && item.billKey ? (
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center shrink-0 ${billStyle.iconBoxClass}`}
              aria-hidden="true"
            >
              <BillCategoryIcon billKey={item.billKey} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          ) : null}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span
                className={`text-xs font-semibold truncate ${
                  roommateColor ? roommateColor.textClass : 'text-zinc-100'
                }`}
              >
                {title}
              </span>
              <DueStatusBadge
                status={{ kind: item.status, daysDiff: item.daysDiff }}
                dueDate={item.dueDate}
                lang={lang}
                compact
              />
            </div>

            <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 flex-wrap min-w-0">
              <span className="truncate">{monthLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num tabular-nums whitespace-nowrap">
                {formatShortDueDate(item.dueDate, lang, true)}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Urgency-Colored Amount + One-Click Mark Paid (Admin) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`text-xs font-mono-num tabular-nums whitespace-nowrap ${amountColorClass}`}>
            {formatBaht(item.amount)}
          </span>

          {isAdmin && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickMarkPaid(item);
              }}
              title={t.quickMarkPaid}
              aria-label={`${t.quickMarkPaid} — ${title} (${monthLabel})`}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950 transition-colors shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
            </button>
          )}
        </div>
      </div>
    );
  };

  const filterOptions: Array<{
    key: ReminderFilter;
    label: string;
    count: number;
  }> = [
    { key: 'all', label: t.filterAll, count: reminders.length },
    { key: 'roommates', label: t.filterRoommates, count: allRoommates.length },
    { key: 'bills', label: t.filterBills, count: allBills.length },
    { key: 'overdue', label: t.filterOverdueOnly, count: allOverdueCount },
  ];

  const roommateOverdueCount = filteredRoommates.filter(
    (r) => r.status === 'overdue'
  ).length;
  const billsOverdueCount = filteredBills.filter(
    (r) => r.status === 'overdue'
  ).length;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] sm:hidden"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-label={t.remindersTitle}
        className="fixed inset-x-3 top-14 mx-auto w-auto max-w-[calc(100vw-1.5rem)] sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[440px] sm:max-w-lg z-50 rounded-2xl bg-[#131822] border border-white/[0.12] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
      >
      {/* Header */}
      <div className="px-3.5 sm:px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
          <h3 className="font-display text-sm font-semibold text-zinc-50 truncate">
            {t.remindersTitle}
          </h3>
          {reminders.length > 0 && (
            <span className="text-[11px] font-mono-num tabular-nums text-zinc-400 shrink-0">
              ({reminders.length})
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Filter Pills */}
      {reminders.length > 0 && (
        <div
          className="px-3.5 pt-3 pb-2 border-b border-white/[0.06] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0"
          role="tablist"
          aria-label="Filter reminders"
        >
          {filterOptions.map((opt) => {
            const isSelected = activeFilter === opt.key;
            const isOverdueFilter = opt.key === 'overdue';
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveFilter(opt.key)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  isSelected
                    ? isOverdueFilter
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                      : 'bg-zinc-100 border-zinc-100 text-zinc-950'
                    : 'bg-[#0B0E14] border-white/[0.08] text-zinc-400 hover:text-zinc-100 hover:border-white/[0.18]'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`font-mono-num text-[10px] ${
                    isSelected
                      ? isOverdueFilter
                        ? 'text-rose-200'
                        : 'text-zinc-700'
                      : 'text-zinc-500'
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Scrollable Grouped Reminder Sections */}
      <div className="p-3.5 overflow-y-auto space-y-4 flex-1">
        {reminders.length === 0 ? (
          <div className="py-7 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-emerald-400/80 mx-auto" />
            <p className="text-xs text-zinc-400">{t.remindersEmpty}</p>
          </div>
        ) : !hasAnyVisible ? (
          <div className="py-7 text-center space-y-2">
            <CheckCircle2 className="w-6 h-6 text-zinc-500 mx-auto" />
            <p className="text-xs text-zinc-400">{t.remindersFilteredEmpty}</p>
          </div>
        ) : (
          <>
            {/* Section A: Roommate Collections (Indigo/Violet Accent) */}
            {filteredRoommates.length > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setRoommatesCollapsed((v) => !v)}
                  aria-expanded={!roommatesCollapsed}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-violet-500/[0.1] border border-violet-500/25 hover:bg-violet-500/[0.15] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {roommatesCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                    )}
                    <Users className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                    <span className="text-xs font-semibold text-violet-200 truncate">
                      {t.remindersSectionRoommates}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {roommateOverdueCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/35 text-[10px] font-bold font-mono-num text-rose-300">
                        {roommateOverdueCount} {t.filterOverdueOnly}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/30 text-[11px] font-bold font-mono-num text-violet-200">
                      {filteredRoommates.length}
                    </span>
                  </div>
                </button>

                {!roommatesCollapsed && (
                  <div className="space-y-1.5">
                    {filteredRoommates.map(renderReminderRow)}
                  </div>
                )}
              </div>
            )}

            {/* Section B: Outgoing Bills (Amber/Orange Accent) */}
            {filteredBills.length > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setBillsCollapsed((v) => !v)}
                  aria-expanded={!billsCollapsed}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/[0.1] border border-amber-500/25 hover:bg-amber-500/[0.15] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {billsCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    )}
                    <Receipt className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="text-xs font-semibold text-amber-200 truncate">
                      {t.remindersSectionBills}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {billsOverdueCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/35 text-[10px] font-bold font-mono-num text-rose-300">
                        {billsOverdueCount} {t.filterOverdueOnly}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-[11px] font-bold font-mono-num text-amber-200">
                      {filteredBills.length}
                    </span>
                  </div>
                </button>

                {!billsCollapsed && (
                  <div className="space-y-1.5">
                    {filteredBills.map(renderReminderRow)}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Browser Notifications Opt-In Footer */}
      <div className="px-3.5 sm:px-4 py-3 bg-[#0B0E14]/90 border-t border-white/[0.08] space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={notificationPermission === 'unsupported'}
            onClick={onToggleBrowserReminders}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 min-w-0 max-w-full ${
              browserPrefs.enabled && notificationPermission === 'granted'
                ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-[#19202D] border border-white/[0.1] text-zinc-100 hover:bg-[#222B3B]'
            }`}
          >
            {browserPrefs.enabled && notificationPermission === 'granted' ? (
              <>
                <BellRing className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.browserRemindersEnabled}</span>
              </>
            ) : (
              <>
                <BellOff className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                <span className="truncate">{t.enableBrowserReminders}</span>
              </>
            )}
          </button>

          {/* Lead Time Selector */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#131822] border border-white/[0.08] shrink-0"
            role="group"
            aria-label={t.reminderLeadTimeLabel}
          >
            {([1, 2, 3] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => onChangeLeadDays(days)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  browserPrefs.leadDays === days
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {t.leadDaysOption(days)}
              </button>
            ))}
          </div>
        </div>

        {notificationPermission === 'denied' && (
          <p className="text-[11px] text-rose-300/90 leading-snug">
            {t.browserRemindersDenied}
          </p>
        )}
        {notificationPermission === 'unsupported' && (
          <p className="text-[11px] text-zinc-500 leading-snug">
            {t.browserRemindersUnsupported}
          </p>
        )}
      </div>
      </div>
    </>
  );
}

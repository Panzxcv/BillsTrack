import type {
  BillDueDates,
  BillKey,
  BrowserReminderPrefs,
  DueDateDefaults,
  DueStatusResult,
  Language,
  MonthRecord,
  ReminderItem,
  RoommateProfile,
} from '../types';
import { BILL_KEYS, calcMemberSummary } from './calculations';

export const DEFAULT_DUE_DATE_DEFAULTS: DueDateDefaults = {
  roommateDay: 28,
  outgoingDays: {
    rent: 5,
    water: 5,
    electricity: 5,
    internet: 5,
  },
};

export const DEFAULT_BROWSER_REMINDER_PREFS: BrowserReminderPrefs = {
  enabled: false,
  leadDays: 2,
};

const THAI_MONTH_ABBR = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const EN_MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function clampDayOfMonth(day: number, fallback: number): number {
  const n = Math.round(Number(day));
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(31, n);
}

export function normalizeDueDateDefaults(raw: unknown): DueDateDefaults {
  if (!raw || typeof raw !== 'object') {
    return {
      roommateDay: DEFAULT_DUE_DATE_DEFAULTS.roommateDay,
      outgoingDays: { ...DEFAULT_DUE_DATE_DEFAULTS.outgoingDays },
    };
  }
  const rec = raw as Partial<DueDateDefaults> & {
    outgoingDays?: Partial<DueDateDefaults['outgoingDays']>;
  };
  return {
    roommateDay: clampDayOfMonth(
      rec.roommateDay ?? DEFAULT_DUE_DATE_DEFAULTS.roommateDay,
      DEFAULT_DUE_DATE_DEFAULTS.roommateDay
    ),
    outgoingDays: {
      rent: clampDayOfMonth(
        rec.outgoingDays?.rent ?? DEFAULT_DUE_DATE_DEFAULTS.outgoingDays.rent,
        DEFAULT_DUE_DATE_DEFAULTS.outgoingDays.rent
      ),
      water: clampDayOfMonth(
        rec.outgoingDays?.water ?? DEFAULT_DUE_DATE_DEFAULTS.outgoingDays.water,
        DEFAULT_DUE_DATE_DEFAULTS.outgoingDays.water
      ),
      electricity: clampDayOfMonth(
        rec.outgoingDays?.electricity ??
          DEFAULT_DUE_DATE_DEFAULTS.outgoingDays.electricity,
        DEFAULT_DUE_DATE_DEFAULTS.outgoingDays.electricity
      ),
      internet: clampDayOfMonth(
        rec.outgoingDays?.internet ?? DEFAULT_DUE_DATE_DEFAULTS.outgoingDays.internet,
        DEFAULT_DUE_DATE_DEFAULTS.outgoingDays.internet
      ),
    },
  };
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDateParts(
  iso: string | undefined
): { year: number; month: number; day: number } | null {
  if (!iso) return null;
  const match = iso.trim().match(ISO_DATE_RE);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function buildDateForMonth(monthId: string, dayOfMonth: number): string {
  const [yStr, mStr] = monthId.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = Math.max(1, Math.min(12, Number(mStr) || 1));
  const maxDaysInMonth = new Date(year, month, 0).getDate();
  const safeDay = Math.max(1, Math.min(maxDaysInMonth, Math.round(dayOfMonth)));
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function buildDateForNextMonth(monthId: string, dayOfMonth: number): string {
  const [yStr, mStr] = monthId.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = Math.max(1, Math.min(12, Number(mStr) || 1));
  const nextYear = month >= 12 ? year + 1 : year;
  const nextMonth = month >= 12 ? 1 : month + 1;
  const maxDaysInNextMonth = new Date(nextYear, nextMonth, 0).getDate();
  const safeDay = Math.max(1, Math.min(maxDaysInNextMonth, Math.round(dayOfMonth)));
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function buildOutgoingFifthNextMonthDueDates(monthId: string): BillDueDates {
  const targetDate = buildDateForNextMonth(monthId, 5);
  return {
    rent: targetDate,
    water: targetDate,
    electricity: targetDate,
    internet: targetDate,
  };
}

export function applyDueDateDefaultsToMonth(
  month: MonthRecord,
  defaults: DueDateDefaults,
  options?: { overwriteExisting?: boolean }
): MonthRecord {
  const overwrite = Boolean(options?.overwriteExisting);
  const existingOutgoing = month.outgoingDueDates;

  const nextOutgoingDueDates: BillDueDates = {
    rent:
      overwrite || existingOutgoing?.rent === undefined
        ? buildDateForNextMonth(month.monthId, defaults.outgoingDays.rent)
        : existingOutgoing.rent,
    water:
      overwrite || existingOutgoing?.water === undefined
        ? buildDateForNextMonth(month.monthId, defaults.outgoingDays.water)
        : existingOutgoing.water,
    electricity:
      overwrite || existingOutgoing?.electricity === undefined
        ? buildDateForNextMonth(month.monthId, defaults.outgoingDays.electricity)
        : existingOutgoing.electricity,
    internet:
      overwrite || existingOutgoing?.internet === undefined
        ? buildDateForNextMonth(month.monthId, defaults.outgoingDays.internet)
        : existingOutgoing.internet,
  };

  const defaultRoommateDate = buildDateForMonth(month.monthId, defaults.roommateDay);
  const nextMembers = Object.fromEntries(
    Object.entries(month.members).map(([memberId, record]) => [
      memberId,
      {
        ...record,
        dueDate:
          overwrite || record.dueDate === undefined
            ? defaultRoommateDate
            : record.dueDate,
      },
    ])
  );

  return {
    ...month,
    outgoingDueDates: nextOutgoingDueDates,
    members: nextMembers,
  };
}

export function diffDaysFromToday(
  dueDateIso: string | undefined,
  todayIso: string = getTodayIsoDate()
): number | null {
  const dueParts = parseIsoDateParts(dueDateIso);
  const todayParts = parseIsoDateParts(todayIso);
  if (!dueParts || !todayParts) return null;

  const dueUtc = Date.UTC(dueParts.year, dueParts.month - 1, dueParts.day);
  const todayUtc = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day);
  return Math.round((dueUtc - todayUtc) / 86_400_000);
}

export function evaluateDueStatus(
  dueDateIso: string | undefined,
  isPaid: boolean,
  todayIso: string = getTodayIsoDate()
): DueStatusResult {
  if (isPaid) {
    return { kind: 'paid', daysDiff: null };
  }
  const daysDiff = diffDaysFromToday(dueDateIso, todayIso);
  if (daysDiff === null) {
    return { kind: 'none', daysDiff: null };
  }
  if (daysDiff < 0) {
    return { kind: 'overdue', daysDiff };
  }
  if (daysDiff <= 3) {
    return { kind: 'due_soon', daysDiff };
  }
  return { kind: 'upcoming', daysDiff };
}

export function formatShortDueDate(
  dueDateIso: string | undefined,
  lang: Language,
  includeYear = false
): string {
  const parts = parseIsoDateParts(dueDateIso);
  if (!parts) return '';
  const monthAbbr =
    lang === 'th'
      ? THAI_MONTH_ABBR[parts.month - 1]
      : EN_MONTH_ABBR[parts.month - 1];
  if (includeYear) {
    const yy = String(parts.year).slice(-2);
    return `${parts.day} ${monthAbbr} ${yy}`;
  }
  return `${parts.day} ${monthAbbr}`;
}

export function collectReminders(
  months: MonthRecord[],
  roommates: RoommateProfile[],
  billLabels: { th: Record<BillKey, string>; en: Record<BillKey, string> },
  resolveMemberName: (id: string, lang: Language, list?: RoommateProfile[]) => string,
  todayIso: string = getTodayIsoDate()
): ReminderItem[] {
  const items: ReminderItem[] = [];

  for (const month of months) {
    // 1. Outgoing bills
    for (const billKey of BILL_KEYS) {
      const amount = Number(month.outgoingActual[billKey]) || 0;
      const isPaid = Boolean(month.outgoingPaid[billKey]);
      const dueDate = month.outgoingDueDates?.[billKey];
      if (isPaid || amount <= 0 || !dueDate) continue;

      const status = evaluateDueStatus(dueDate, false, todayIso);
      if (status.kind === 'none' || status.kind === 'paid' || status.daysDiff === null) {
        continue;
      }

      items.push({
        id: `outgoing:${month.monthId}:${billKey}`,
        kind: 'outgoing',
        monthId: month.monthId,
        monthLabelTH: month.labelTH,
        monthLabelEN: month.labelEN,
        billKey,
        titleTH: billLabels.th[billKey],
        titleEN: billLabels.en[billKey],
        amount,
        dueDate,
        daysDiff: status.daysDiff,
        status: status.kind,
      });
    }

    // 2. Roommate cards
    for (const [memberId, member] of Object.entries(month.members)) {
      const summary = calcMemberSummary(member);
      if (summary.status === 'paid' || summary.pending <= 0 || !member.dueDate) continue;

      const status = evaluateDueStatus(member.dueDate, false, todayIso);
      if (status.kind === 'none' || status.kind === 'paid' || status.daysDiff === null) {
        continue;
      }

      items.push({
        id: `roommate:${month.monthId}:${memberId}`,
        kind: 'roommate',
        monthId: month.monthId,
        monthLabelTH: month.labelTH,
        monthLabelEN: month.labelEN,
        memberId,
        titleTH: resolveMemberName(memberId, 'th', roommates),
        titleEN: resolveMemberName(memberId, 'en', roommates),
        amount: summary.pending,
        dueDate: member.dueDate,
        daysDiff: status.daysDiff,
        status: status.kind,
      });
    }
  }

  return items.sort((a, b) => {
    if (a.daysDiff !== b.daysDiff) return a.daysDiff - b.daysDiff;
    return a.monthId.localeCompare(b.monthId);
  });
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsLocalDateTime(date: Date): string {
  return (
    `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`
  );
}

function formatIcsUtcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

export function resolveMonthReminderDate(
  month: MonthRecord,
  todayIso: string = getTodayIsoDate()
): string {
  const unpaidDates: string[] = [];
  const allDates: string[] = [];

  for (const billKey of BILL_KEYS) {
    const due = month.outgoingDueDates?.[billKey];
    if (!parseIsoDateParts(due) || !due) continue;
    allDates.push(due);
    const amount = Number(month.outgoingActual[billKey]) || 0;
    const isPaid = Boolean(month.outgoingPaid[billKey]);
    if (!isPaid && amount > 0) {
      unpaidDates.push(due);
    }
  }

  for (const member of Object.values(month.members)) {
    const due = member.dueDate;
    if (!parseIsoDateParts(due) || !due) continue;
    allDates.push(due);
    const summary = calcMemberSummary(member);
    if (summary.status !== 'paid' && summary.pending > 0) {
      unpaidDates.push(due);
    }
  }

  if (unpaidDates.length > 0) {
    const upcomingUnpaid = unpaidDates.filter((d) => d >= todayIso).sort();
    if (upcomingUnpaid.length > 0) {
      return upcomingUnpaid[0];
    }
    return [...unpaidDates].sort()[0];
  }

  if (allDates.length > 0) {
    return [...allDates].sort()[0];
  }

  return buildDateForMonth(month.monthId, 1);
}

/**
 * Downloads a standard RFC 5545 .ics calendar reminder scheduled for 9:00 AM
 * 2 days before the due date (compatible with Apple Calendar, Google Calendar, Outlook).
 */
export function downloadIcsReminder(params: {
  uidKey: string;
  summary: string;
  description: string;
  dueDateIso: string;
  filenameSlug: string;
}): boolean {
  const parts = parseIsoDateParts(params.dueDateIso);
  if (!parts) return false;

  // 2 days before due date at 09:00 AM local time
  const reminderStart = new Date(parts.year, parts.month - 1, parts.day - 2, 9, 0, 0);
  const reminderEnd = new Date(parts.year, parts.month - 1, parts.day - 2, 9, 30, 0);
  const dtStamp = formatIcsUtcStamp(new Date());
  const uid = `${params.uidKey.replace(/[^a-zA-Z0-9_-]/g, '-')}-${params.dueDateIso}@billstrack`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BillsTrack//Rent & Utility Tracker//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${formatIcsLocalDateTime(reminderStart)}`,
    `DTEND:${formatIcsLocalDateTime(reminderEnd)}`,
    `SUMMARY:${escapeIcsText(params.summary)}`,
    `DESCRIPTION:${escapeIcsText(params.description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(params.summary)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const icsContent = `${lines.join('\r\n')}\r\n`;
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeSlug = params.filenameSlug
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'payment-reminder';
  link.download = `${safeSlug}-${params.dueDateIso}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}

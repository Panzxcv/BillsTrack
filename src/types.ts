export type Language = 'th' | 'en';

export type BillKey = 'rent' | 'water' | 'electricity' | 'internet';
export type UtilityBillKey = 'water' | 'electricity' | 'internet';

export type CoreMemberId = 'พี่เอิ้ก' | 'ปั้น' | 'เรน';
export type OptionalMemberId = 'หยวน';
export type MemberId = CoreMemberId | OptionalMemberId | string;

export interface BillAmounts {
  rent: number;
  water: number;
  electricity: number;
  internet: number;
}

export interface BillPaidFlags {
  rent: boolean;
  water: boolean;
  electricity: boolean;
  internet: boolean;
}

export interface BillDueDates {
  rent?: string; // YYYY-MM-DD
  water?: string; // YYYY-MM-DD
  electricity?: string; // YYYY-MM-DD
  internet?: string; // YYYY-MM-DD
}

export interface MemberRecord {
  rent: number;
  water: number;
  electricity: number;
  internet: number;
  offering: number;
  paid: BillPaidFlags;
  dueDate?: string; // YYYY-MM-DD
}

export interface MonthRecord {
  monthId: string; // e.g. "2026-11"
  labelTH: string; // e.g. "พฤศจิกายน 26"
  labelEN: string; // e.g. "Nov 26"
  outgoingActual: BillAmounts;
  outgoingPaid: BillPaidFlags;
  outgoingDueDates?: BillDueDates;
  members: Record<string, MemberRecord>;
  updatedAt?: string; // ISO timestamp for Firestore sync tracking
}

export interface AppConfigDoc {
  roommates: RoommateProfile[];
  dueDateDefaults: DueDateDefaults;
  adminEmails: string[];
  updatedAt: string;
}

export interface DueDateDefaults {
  roommateDay: number; // 1–31 (e.g. 28)
  outgoingDays: {
    rent: number; // 1–31 (e.g. 1)
    water: number; // 1–31 (e.g. 5)
    electricity: number; // 1–31 (e.g. 5)
    internet: number; // 1–31 (e.g. 5)
  };
}

export interface BrowserReminderPrefs {
  enabled: boolean;
  leadDays: 1 | 2 | 3;
}

export type DueStatusKind = 'paid' | 'overdue' | 'due_soon' | 'upcoming' | 'none';

export interface DueStatusResult {
  kind: DueStatusKind;
  daysDiff: number | null; // dueDate - today in calendar days
}

export interface ReminderItem {
  id: string;
  kind: 'outgoing' | 'roommate';
  monthId: string;
  monthLabelTH: string;
  monthLabelEN: string;
  billKey?: BillKey;
  memberId?: string;
  titleTH: string;
  titleEN: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  daysDiff: number;
  status: 'overdue' | 'due_soon' | 'upcoming';
}

export interface FirebaseConfigValues {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  databaseId?: string;
}

export type SyncMode = 'local' | 'connecting' | 'live' | 'error';

export interface SyncState {
  mode: SyncMode;
  source: 'none' | 'env' | 'localStorage' | 'default';
  errorMessage?: string;
  isSyncing?: boolean;
  fromCache?: boolean;
  lastSyncedAt?: number;
}

export interface AuthUserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
}

export interface RoommateProfile {
  id: string;
  labelTH: string;
  labelEN: string;
  defaultRent: number;
  splitsUtilities: boolean;
  color?: string; // Hex swatch color e.g. "#10B981"
}

import { deleteApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  cloneDefaultRoommates,
  cloneSeedMonths,
  FIXED_OUTGOING_RENT,
  isCoreMonthId,
} from '../data/seedData';
import type {
  AuthUserProfile,
  BrowserReminderPrefs,
  DueDateDefaults,
  FirebaseConfigValues,
  Language,
  MonthRecord,
  RoommateProfile,
  SyncState,
} from '../types';
import {
  applyDueDateDefaultsToMonth,
  DEFAULT_BROWSER_REMINDER_PREFS,
  normalizeDueDateDefaults,
} from '../utils/dueDates';
import { getDefaultColorForMemberId } from '../utils/accentColors';

export const LS_KEYS = {
  MONTHS: 'bp_rs_months_v1',
  LANGUAGE: 'bp_rs_lang_v1',
  ADMIN_PIN: 'bp_rs_admin_pin_v1',
  ADMIN_EMAILS: 'bp_rs_admin_emails_v1',
  ROOMMATES: 'bp_rs_roommates_v1',
  DUE_DATE_DEFAULTS: 'bp_rs_due_date_defaults_v1',
  BROWSER_REMINDERS: 'bp_rs_browser_reminders_v1',
  NOTIFIED_LOG: 'bp_rs_notified_log_v1',
  FIREBASE_CONFIG: 'bp_rs_firebase_config_v1',
  FIREBASE_DISABLED: 'bp_rs_firebase_disabled_v1',
  RENT_MIGRATED_LOCAL: 'bp_rs_rent_13500_local_v1',
  RENT_MIGRATED_CLOUD: 'bp_rs_rent_13500_cloud_v1',
} as const;

export const DEFAULT_FIREBASE_CONFIG: FirebaseConfigValues = {
  apiKey: 'AIzaSyBWU8AhXIdPm4U9HEM_RLhSix9CawcI4eY',
  authDomain: 'gen-lang-client-0067716366.firebaseapp.com',
  projectId: 'gen-lang-client-0067716366',
  storageBucket: 'gen-lang-client-0067716366.firebasestorage.app',
  messagingSenderId: '1028426341683',
  appId: '1:1028426341683:web:847105c38d513317a83246',
};

export const DEFAULT_ADMIN_PIN = '1234';
const FIREBASE_APP_NAME = 'bp-rs-tracker-app';

export function mergeWithCoreMonths(months: MonthRecord[]): {
  merged: MonthRecord[];
  missingCoreMonths: MonthRecord[];
} {
  const byId = new Map<string, MonthRecord>();
  for (const m of months) {
    byId.set(m.monthId, m);
  }

  const missingCoreMonths: MonthRecord[] = [];
  for (const coreMonth of cloneSeedMonths()) {
    if (!byId.has(coreMonth.monthId)) {
      byId.set(coreMonth.monthId, coreMonth);
      missingCoreMonths.push(coreMonth);
    }
  }

  return {
    merged: sortMonthsAsc(Array.from(byId.values())),
    missingCoreMonths,
  };
}

function normalizeRentToFixed(months: MonthRecord[]): {
  normalized: MonthRecord[];
  changedMonths: MonthRecord[];
} {
  const changedMonths: MonthRecord[] = [];
  const normalized = months.map((m) => {
    if (m.outgoingActual.rent !== FIXED_OUTGOING_RENT) {
      const updated: MonthRecord = {
        ...m,
        outgoingActual: {
          ...m.outgoingActual,
          rent: FIXED_OUTGOING_RENT,
        },
      };
      changedMonths.push(updated);
      return updated;
    }
    return m;
  });
  return { normalized, changedMonths };
}

function hasMigratedFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function setMigratedFlag(key: string): void {
  try {
    localStorage.setItem(key, 'true');
  } catch {
    // Ignore
  }
}

function ensureMonthDueDates(
  months: MonthRecord[],
  defaults: DueDateDefaults
): { updated: MonthRecord[]; didBackfill: boolean } {
  let didBackfill = false;
  const updated = months.map((m) => {
    const missingOutgoing =
      !m.outgoingDueDates ||
      m.outgoingDueDates.rent === undefined ||
      m.outgoingDueDates.water === undefined ||
      m.outgoingDueDates.electricity === undefined ||
      m.outgoingDueDates.internet === undefined;
    const missingMemberDue = Object.values(m.members).some(
      (mem) => mem.dueDate === undefined
    );
    if (missingOutgoing || missingMemberDue) {
      didBackfill = true;
      return applyDueDateDefaultsToMonth(m, defaults, { overwriteExisting: false });
    }
    return m;
  });
  return { updated, didBackfill };
}

export function loadLocalMonths(): MonthRecord[] {
  const defaults = loadLocalDueDateDefaults();
  try {
    const raw = localStorage.getItem(LS_KEYS.MONTHS);
    if (!raw) {
      const seeded = cloneSeedMonths();
      saveLocalMonths(seeded);
      setMigratedFlag(LS_KEYS.RENT_MIGRATED_LOCAL);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const { merged, missingCoreMonths } = mergeWithCoreMonths(parsed);
      const { updated: withDueDates, didBackfill } = ensureMonthDueDates(merged, defaults);
      const needsRentMigration = !hasMigratedFlag(LS_KEYS.RENT_MIGRATED_LOCAL);
      if (needsRentMigration) {
        const { normalized, changedMonths } = normalizeRentToFixed(withDueDates);
        if (missingCoreMonths.length > 0 || changedMonths.length > 0 || didBackfill) {
          saveLocalMonths(normalized);
        }
        setMigratedFlag(LS_KEYS.RENT_MIGRATED_LOCAL);
        return normalized;
      }
      if (missingCoreMonths.length > 0 || didBackfill) {
        saveLocalMonths(withDueDates);
      }
      return withDueDates;
    }
  } catch {
    // Fall back safely to seed data if storage is corrupted or unavailable
  }
  const seeded = cloneSeedMonths();
  saveLocalMonths(seeded);
  setMigratedFlag(LS_KEYS.RENT_MIGRATED_LOCAL);
  return seeded;
}

export function saveLocalMonths(months: MonthRecord[]): void {
  try {
    localStorage.setItem(LS_KEYS.MONTHS, JSON.stringify(sortMonthsAsc(months)));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function sortMonthsAsc(months: MonthRecord[]): MonthRecord[] {
  return [...months].sort((a, b) => a.monthId.localeCompare(b.monthId));
}

export function loadLanguage(): Language {
  try {
    const stored = localStorage.getItem(LS_KEYS.LANGUAGE);
    if (stored === 'en' || stored === 'th') return stored;
  } catch {
    // Ignore
  }
  return 'th';
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(LS_KEYS.LANGUAGE, lang);
  } catch {
    // Ignore
  }
}

export function loadAdminPin(): string {
  try {
    const stored = localStorage.getItem(LS_KEYS.ADMIN_PIN);
    if (stored && /^\d{4}$/.test(stored)) return stored;
  } catch {
    // Ignore
  }
  return DEFAULT_ADMIN_PIN;
}

export function saveAdminPin(pin: string): void {
  try {
    localStorage.setItem(LS_KEYS.ADMIN_PIN, pin);
  } catch {
    // Ignore
  }
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmailList(rawEmails: string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of rawEmails) {
    const normalized = String(item || '').trim().toLowerCase();
    if (normalized && SIMPLE_EMAIL_RE.test(normalized) && !seen.has(normalized)) {
      seen.add(normalized);
      clean.push(normalized);
    }
  }
  return clean;
}

export function parseAdminEmailsInput(input: string): {
  emails: string[];
  invalidEntries: string[];
} {
  const tokens = input
    .split(/[\n,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const emails: string[] = [];
  const invalidEntries: string[] = [];
  const seen = new Set<string>();

  for (const token of tokens) {
    if (SIMPLE_EMAIL_RE.test(token)) {
      if (!seen.has(token)) {
        seen.add(token);
        emails.push(token);
      }
    } else {
      invalidEntries.push(token);
    }
  }

  return { emails, invalidEntries };
}

export function loadLocalAdminEmails(): string[] {
  try {
    const raw = localStorage.getItem(LS_KEYS.ADMIN_EMAILS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return normalizeEmailList(parsed);
    }
  } catch {
    // Ignore
  }
  return [];
}

export function saveLocalAdminEmails(emails: string[]): void {
  try {
    localStorage.setItem(LS_KEYS.ADMIN_EMAILS, JSON.stringify(normalizeEmailList(emails)));
  } catch {
    // Ignore
  }
}

export function normalizeRoommatesList(raw: unknown): RoommateProfile[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const clean: RoommateProfile[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<RoommateProfile>;
    const id = String(rec.id || '').trim();
    const labelTH = String(rec.labelTH || id).trim();
    const labelEN = String(rec.labelEN || labelTH).trim();
    if (!id || !labelTH || seen.has(id)) continue;
    seen.add(id);

    // Keep default rename of Pun -> Pan consistent if legacy value appears
    const normalizedEN = id === 'ปั้น' && labelEN === 'Pun' ? 'Pan' : labelEN;
    const parsedRent = Number(rec.defaultRent);
    const defaultRent =
      Number.isFinite(parsedRent) && parsedRent >= 0 ? Math.round(parsedRent) : 0;

    const rawColor =
      typeof rec.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(rec.color.trim())
        ? rec.color.trim().toUpperCase()
        : getDefaultColorForMemberId(id);

    clean.push({
      id,
      labelTH,
      labelEN: normalizedEN,
      defaultRent,
      splitsUtilities: Boolean(rec.splitsUtilities),
      color: rawColor,
    });
  }

  return clean;
}

export function loadLocalRoommates(): RoommateProfile[] {
  try {
    const raw = localStorage.getItem(LS_KEYS.ROOMMATES);
    if (!raw) {
      const defaults = cloneDefaultRoommates();
      saveLocalRoommates(defaults);
      return defaults;
    }
    const parsed = normalizeRoommatesList(JSON.parse(raw));
    if (parsed.length > 0) return parsed;
  } catch {
    // Fall back safely to defaults
  }
  const defaults = cloneDefaultRoommates();
  saveLocalRoommates(defaults);
  return defaults;
}

export function saveLocalRoommates(roommates: RoommateProfile[]): void {
  try {
    const clean = normalizeRoommatesList(roommates);
    localStorage.setItem(LS_KEYS.ROOMMATES, JSON.stringify(clean));
  } catch {
    // Ignore
  }
}

export function loadLocalDueDateDefaults(): DueDateDefaults {
  try {
    const raw = localStorage.getItem(LS_KEYS.DUE_DATE_DEFAULTS);
    if (raw) {
      return normalizeDueDateDefaults(JSON.parse(raw));
    }
  } catch {
    // Ignore
  }
  return normalizeDueDateDefaults(null);
}

export function saveLocalDueDateDefaults(defaults: DueDateDefaults): void {
  try {
    localStorage.setItem(
      LS_KEYS.DUE_DATE_DEFAULTS,
      JSON.stringify(normalizeDueDateDefaults(defaults))
    );
  } catch {
    // Ignore
  }
}

export function loadBrowserReminderPrefs(): BrowserReminderPrefs {
  try {
    const raw = localStorage.getItem(LS_KEYS.BROWSER_REMINDERS);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BrowserReminderPrefs>;
      const lead = parsed.leadDays === 1 || parsed.leadDays === 2 || parsed.leadDays === 3
        ? parsed.leadDays
        : DEFAULT_BROWSER_REMINDER_PREFS.leadDays;
      return {
        enabled: Boolean(parsed.enabled),
        leadDays: lead,
      };
    }
  } catch {
    // Ignore
  }
  return { ...DEFAULT_BROWSER_REMINDER_PREFS };
}

export function saveBrowserReminderPrefs(prefs: BrowserReminderPrefs): void {
  try {
    localStorage.setItem(LS_KEYS.BROWSER_REMINDERS, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

export function loadNotifiedIdsForDate(todayIso: string): Set<string> {
  try {
    const raw = localStorage.getItem(LS_KEYS.NOTIFIED_LOG);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { date?: string; ids?: unknown };
    if (parsed.date === todayIso && Array.isArray(parsed.ids)) {
      return new Set(parsed.ids.map(String));
    }
  } catch {
    // Ignore
  }
  return new Set();
}

export function saveNotifiedIdsForDate(todayIso: string, ids: Set<string>): void {
  try {
    localStorage.setItem(
      LS_KEYS.NOTIFIED_LOG,
      JSON.stringify({ date: todayIso, ids: Array.from(ids) })
    );
  } catch {
    // Ignore
  }
}

function sanitizePhotoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('https://')) {
    return trimmed;
  }
  return null;
}

export function getEnvFirebaseConfig(): FirebaseConfigValues | null {
  try {
    const env = import.meta.env as Record<string, string | undefined>;
    const apiKey = env.VITE_FIREBASE_API_KEY?.trim() || '';
    const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim() || '';
    if (!apiKey || !projectId) return null;
    return {
      apiKey,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
      projectId,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || `${projectId}.appspot.com`,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
      appId: env.VITE_FIREBASE_APP_ID?.trim() || '',
    };
  } catch {
    return null;
  }
}

export function loadSavedFirebaseConfig(): FirebaseConfigValues | null {
  try {
    const raw = localStorage.getItem(LS_KEYS.FIREBASE_CONFIG);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseConfigValues>;
    if (parsed.apiKey?.trim() && parsed.projectId?.trim()) {
      return {
        apiKey: parsed.apiKey.trim(),
        authDomain: parsed.authDomain?.trim() || '',
        projectId: parsed.projectId.trim(),
        storageBucket: parsed.storageBucket?.trim() || '',
        messagingSenderId: parsed.messagingSenderId?.trim() || '',
        appId: parsed.appId?.trim() || '',
      };
    }
  } catch {
    // Ignore invalid stored config
  }
  return null;
}

export function saveFirebaseConfig(config: FirebaseConfigValues | null): void {
  try {
    if (!config) {
      localStorage.removeItem(LS_KEYS.FIREBASE_CONFIG);
      localStorage.setItem(LS_KEYS.FIREBASE_DISABLED, 'true');
    } else {
      localStorage.removeItem(LS_KEYS.FIREBASE_DISABLED);
      localStorage.setItem(LS_KEYS.FIREBASE_CONFIG, JSON.stringify(config));
    }
  } catch {
    // Ignore
  }
}

export function isFirebaseManuallyDisabled(): boolean {
  try {
    return localStorage.getItem(LS_KEYS.FIREBASE_DISABLED) === 'true';
  } catch {
    return false;
  }
}

export function getActiveFirebaseConfig(): {
  config: FirebaseConfigValues | null;
  source: 'none' | 'env' | 'localStorage' | 'default';
} {
  if (isFirebaseManuallyDisabled()) {
    return { config: null, source: 'none' };
  }
  const saved = loadSavedFirebaseConfig();
  if (saved) return { config: saved, source: 'localStorage' };
  const fromEnv = getEnvFirebaseConfig();
  if (fromEnv) return { config: fromEnv, source: 'env' };
  return { config: DEFAULT_FIREBASE_CONFIG, source: 'default' };
}

/**
 * Parses either strict JSON or pasted JS object snippets from Firebase Console:
 * e.g. `const firebaseConfig = { apiKey: "...", projectId: "..." };`
 */
export function parseFirebaseConfigText(input: string): FirebaseConfigValues | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. Try direct JSON parse first
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && parsed.apiKey && parsed.projectId) {
      return {
        apiKey: String(parsed.apiKey).trim(),
        authDomain: String(parsed.authDomain || '').trim(),
        projectId: String(parsed.projectId).trim(),
        storageBucket: String(parsed.storageBucket || '').trim(),
        messagingSenderId: String(parsed.messagingSenderId || '').trim(),
        appId: String(parsed.appId || '').trim(),
      };
    }
  } catch {
    // Fall through to regex extraction for JS object literals
  }

  // 2. Regex extraction for JS object literals with single/double/unquoted keys
  const extractField = (key: string): string => {
    const pattern = new RegExp(`["']?${key}["']?\\s*:\\s*["'\`]([^"'\`]+)["'\`]`, 'i');
    const match = trimmed.match(pattern);
    return match ? match[1].trim() : '';
  };

  const apiKey = extractField('apiKey');
  const projectId = extractField('projectId');
  if (!apiKey || !projectId) return null;

  return {
    apiKey,
    authDomain: extractField('authDomain'),
    projectId,
    storageBucket: extractField('storageBucket'),
    messagingSenderId: extractField('messagingSenderId'),
    appId: extractField('appId'),
  };
}

let activeApp: FirebaseApp | null = null;
let activeDb: Firestore | null = null;
let activeAuth: Auth | null = null;
let activeConfigKey: string | null = null;
let connectSeq = 0;

function getConfigKey(config: FirebaseConfigValues): string {
  return JSON.stringify({
    apiKey: config.apiKey,
    authDomain: config.authDomain || `${config.projectId}.firebaseapp.com`,
    projectId: config.projectId,
    storageBucket: config.storageBucket,
    messagingSenderId: config.messagingSenderId,
    appId: config.appId,
  });
}

export function getActiveProjectId(): string | null {
  const { config } = getActiveFirebaseConfig();
  return config?.projectId ?? null;
}

function initSafeAuth(app: FirebaseApp): Auth | null {
  try {
    return initializeAuth(app, {
      persistence: [
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    try {
      return getAuth(app);
    } catch {
      return null;
    }
  }
}

function initSafeFirestore(app: FirebaseApp): Firestore {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    return getFirestore(app);
  }
}

async function ensureFirebaseApp(config: FirebaseConfigValues): Promise<{
  app: FirebaseApp;
  db: Firestore;
  auth: Auth | null;
}> {
  const nextKey = getConfigKey(config);
  if (activeApp && activeDb && activeConfigKey === nextKey) {
    if (!activeAuth) {
      activeAuth = initSafeAuth(activeApp);
    }
    return { app: activeApp, db: activeDb, auth: activeAuth };
  }

  await disconnectFirebaseClient();

  const authDomain = config.authDomain?.trim() || `${config.projectId}.firebaseapp.com`;
  const app = initializeApp(
    {
      apiKey: config.apiKey,
      authDomain,
      projectId: config.projectId,
      storageBucket: config.storageBucket || undefined,
      messagingSenderId: config.messagingSenderId || undefined,
      appId: config.appId || undefined,
    },
    FIREBASE_APP_NAME
  );

  const db = initSafeFirestore(app);
  const auth = initSafeAuth(app);

  activeApp = app;
  activeDb = db;
  activeAuth = auth;
  activeConfigKey = nextKey;

  return { app, db, auth };
}

export async function disconnectFirebaseClient(): Promise<void> {
  clearAllPendingDebouncedWrites();
  activeDb = null;
  activeAuth = null;
  activeConfigKey = null;
  if (activeApp) {
    try {
      await deleteApp(activeApp);
    } catch {
      // Ignore cleanup errors
    }
    activeApp = null;
  }
  const existing = getApps().find((a) => a.name === FIREBASE_APP_NAME);
  if (existing) {
    try {
      await deleteApp(existing);
    } catch {
      // Ignore
    }
  }
}

export async function connectFirebaseAndSubscribe(
  config: FirebaseConfigValues,
  source: 'env' | 'localStorage' | 'default',
  localMonthsFallback: MonthRecord[],
  onMonthsUpdate: (months: MonthRecord[]) => void,
  onSyncStateChange: (state: SyncState) => void,
  onAuthUserChange: (user: AuthUserProfile | null) => void,
  onAdminEmailsUpdate: (emails: string[], loadedFromCloud: boolean) => void,
  onRoommatesUpdate: (roommates: RoommateProfile[]) => void,
  onDueDateDefaultsUpdate?: (defaults: DueDateDefaults) => void
): Promise<Unsubscribe | null> {
  const mySeq = ++connectSeq;
  onSyncStateChange({ mode: 'connecting', source });

  try {
    const { db, auth } = await ensureFirebaseApp(config);
    if (mySeq !== connectSeq) return null;

    // Safely subscribe to Firebase Auth state
    let unsubAuth: Unsubscribe | null = null;
    if (auth) {
      try {
        // Resolve any pending redirect result without blocking
        void getRedirectResult(auth, browserPopupRedirectResolver).catch(() => null);

        unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
          if (firebaseUser && firebaseUser.email) {
            onAuthUserChange({
              uid: firebaseUser.uid,
              email: firebaseUser.email.toLowerCase(),
              displayName:
                firebaseUser.displayName || firebaseUser.email.split('@')[0] || 'User',
              photoURL: sanitizePhotoUrl(firebaseUser.photoURL),
            });
          } else {
            onAuthUserChange(null);
          }
        });
      } catch {
        onAuthUserChange(null);
      }
    } else {
      onAuthUserChange(null);
    }

    // Subscribe to settings/config for Authorized Admin Email(s), Roommates Roster & Due Date Defaults
    const settingsDocRef = doc(db, 'settings', 'config');
    const unsubSettings = onSnapshot(
      settingsDocRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data() as {
            adminEmails?: unknown;
            roommates?: unknown;
            dueDateDefaults?: unknown;
          };
          const list = Array.isArray(data?.adminEmails)
            ? normalizeEmailList(data.adminEmails.map(String))
            : [];
          saveLocalAdminEmails(list);
          onAdminEmailsUpdate(list, true);

          const cloudRoommates = normalizeRoommatesList(data?.roommates);
          if (cloudRoommates.length > 0) {
            saveLocalRoommates(cloudRoommates);
            onRoommatesUpdate(cloudRoommates);
          }

          if (data?.dueDateDefaults) {
            const normalizedDefaults = normalizeDueDateDefaults(data.dueDateDefaults);
            saveLocalDueDateDefaults(normalizedDefaults);
            onDueDateDefaultsUpdate?.(normalizedDefaults);
          }
        } else {
          onAdminEmailsUpdate(loadLocalAdminEmails(), true);
        }
      },
      () => {
        onAdminEmailsUpdate(loadLocalAdminEmails(), true);
      }
    );

    const monthsCol = collection(db, 'months');
    let hasAttemptedInitialSeed = false;

    const unsubMonths = onSnapshot(
      monthsCol,
      (snapshot) => {
        onSyncStateChange({ mode: 'live', source });

        if (snapshot.empty) {
          // Wait for server confirmation before seeding so cold IndexedDB cache never overwrites cloud data
          if (!snapshot.metadata.fromCache && !hasAttemptedInitialSeed) {
            hasAttemptedInitialSeed = true;
            const { merged } = mergeWithCoreMonths(localMonthsFallback);
            const { updated } = ensureMonthDueDates(merged, loadLocalDueDateDefaults());
            void pushAllMonthsToFirebase(updated);
          }
          return;
        }

        const docs: MonthRecord[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Partial<MonthRecord>;
          if (data && data.outgoingActual && data.members) {
            const monthId = data.monthId || docSnap.id;
            // Preserve optimistic local state if a debounced write is currently queued for this month
            const pending = pendingDebouncedMonths.get(monthId);
            if (pending) {
              docs.push(pending.month);
              return;
            }
            docs.push({
              monthId,
              labelTH: data.labelTH || docSnap.id,
              labelEN: data.labelEN || docSnap.id,
              outgoingActual: data.outgoingActual,
              outgoingPaid: data.outgoingPaid || {
                rent: false,
                water: false,
                electricity: false,
                internet: false,
              },
              outgoingDueDates: data.outgoingDueDates
                ? { ...data.outgoingDueDates }
                : undefined,
              members: data.members,
            });
          }
        });

        const { merged, missingCoreMonths } = mergeWithCoreMonths(docs);
        const { updated: withDueDates } = ensureMonthDueDates(
          merged,
          loadLocalDueDateDefaults()
        );
        const needsCloudRentMigration = !hasMigratedFlag(LS_KEYS.RENT_MIGRATED_CLOUD);

        let finalMonths = withDueDates;
        let rentChangedMonths: MonthRecord[] = [];
        if (needsCloudRentMigration) {
          const { normalized, changedMonths } = normalizeRentToFixed(withDueDates);
          finalMonths = normalized;
          rentChangedMonths = changedMonths;
        }

        if (!snapshot.metadata.fromCache) {
          const toPushMap = new Map<string, MonthRecord>();
          if (!hasAttemptedInitialSeed) {
            for (const m of missingCoreMonths) {
              toPushMap.set(m.monthId, m);
            }
          }
          if (needsCloudRentMigration) {
            for (const m of rentChangedMonths) {
              toPushMap.set(m.monthId, m);
            }
          }

          if (toPushMap.size > 0) {
            hasAttemptedInitialSeed = true;
            void pushAllMonthsToFirebase(Array.from(toPushMap.values())).then((ok) => {
              if (ok && needsCloudRentMigration) {
                setMigratedFlag(LS_KEYS.RENT_MIGRATED_CLOUD);
              }
            });
          } else if (needsCloudRentMigration) {
            setMigratedFlag(LS_KEYS.RENT_MIGRATED_CLOUD);
          }
        }

        if (finalMonths.length > 0) {
          saveLocalMonths(finalMonths);
          onMonthsUpdate(finalMonths);
        }
      },
      (error) => {
        onSyncStateChange({
          mode: 'error',
          source,
          errorMessage: error?.message || 'Firestore connection error',
        });
      }
    );

    return () => {
      unsubMonths();
      unsubSettings();
      if (unsubAuth) unsubAuth();
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to initialize Firebase';
    onSyncStateChange({ mode: 'error', source, errorMessage: message });
    onAuthUserChange(null);
    return null;
  }
}

export async function signInWithGooglePopup(): Promise<{
  user: AuthUserProfile | null;
  errorCode?: string;
  errorMessage?: string;
}> {
  let auth = activeAuth;

  // Lazily initialize Firebase Auth if user clicks Sign In before effect finishes
  if (!auth) {
    const { config } = getActiveFirebaseConfig();
    if (!config) {
      return {
        user: null,
        errorCode: 'auth/unavailable',
        errorMessage: 'Firebase is not configured',
      };
    }
    try {
      const initialized = await ensureFirebaseApp(config);
      auth = initialized.auth;
    } catch (err) {
      return {
        user: null,
        errorCode: 'auth/init-failed',
        errorMessage: err instanceof Error ? err.message : 'Failed to initialize Firebase Auth',
      };
    }
  }

  if (!auth) {
    return {
      user: null,
      errorCode: 'auth/unavailable',
      errorMessage: 'Firebase Auth could not be initialized',
    };
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    provider.setCustomParameters({ prompt: 'select_account' });

    const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    const u = result.user;
    if (!u || !u.email) {
      return {
        user: null,
        errorCode: 'auth/no-email',
        errorMessage: 'No email returned from Google',
      };
    }
    return {
      user: {
        uid: u.uid,
        email: u.email.toLowerCase(),
        displayName: u.displayName || u.email.split('@')[0] || 'User',
        photoURL: sanitizePhotoUrl(u.photoURL),
      },
    };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : 'auth/error';
    const message = err instanceof Error ? err.message : 'Sign-in failed';
    return { user: null, errorCode: code, errorMessage: message };
  }
}

export async function signOutFromGoogle(): Promise<void> {
  if (!activeAuth) return;
  try {
    await signOut(activeAuth);
  } catch {
    // Ignore sign-out errors
  }
}

export async function saveAdminEmailsToFirebase(emails: string[]): Promise<boolean> {
  const clean = normalizeEmailList(emails);
  saveLocalAdminEmails(clean);
  if (!activeDb) return false;
  try {
    await setDoc(
      doc(activeDb, 'settings', 'config'),
      { adminEmails: clean, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function saveRoommatesToFirebase(
  roommates: RoommateProfile[]
): Promise<boolean> {
  const clean = normalizeRoommatesList(roommates);
  saveLocalRoommates(clean);
  if (!activeDb) return false;
  try {
    await setDoc(
      doc(activeDb, 'settings', 'config'),
      { roommates: clean, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function saveDueDateDefaultsToFirebase(
  defaults: DueDateDefaults
): Promise<boolean> {
  const clean = normalizeDueDateDefaults(defaults);
  saveLocalDueDateDefaults(clean);
  if (!activeDb) return false;
  try {
    await setDoc(
      doc(activeDb, 'settings', 'config'),
      { dueDateDefaults: clean, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

const pendingDebouncedMonths = new Map<
  string,
  { timerId: number; month: MonthRecord }
>();

function clearPendingDebouncedMonth(monthId: string): void {
  const existing = pendingDebouncedMonths.get(monthId);
  if (existing) {
    window.clearTimeout(existing.timerId);
    pendingDebouncedMonths.delete(monthId);
  }
}

function clearAllPendingDebouncedWrites(): void {
  for (const entry of pendingDebouncedMonths.values()) {
    window.clearTimeout(entry.timerId);
  }
  pendingDebouncedMonths.clear();
}

export async function saveMonthToFirebase(month: MonthRecord): Promise<boolean> {
  clearPendingDebouncedMonth(month.monthId);
  if (!activeDb) return false;
  try {
    await setDoc(doc(activeDb, 'months', month.monthId), month);
    return true;
  } catch {
    return false;
  }
}

export function saveMonthToFirebaseDebounced(
  month: MonthRecord,
  delayMs = 300
): void {
  clearPendingDebouncedMonth(month.monthId);
  const timerId = window.setTimeout(() => {
    pendingDebouncedMonths.delete(month.monthId);
    void saveMonthToFirebase(month);
  }, delayMs);
  pendingDebouncedMonths.set(month.monthId, { timerId, month });
}

export async function saveMonthWithBatchToFirebase(month: MonthRecord): Promise<boolean> {
  clearPendingDebouncedMonth(month.monthId);
  if (!activeDb) return false;
  try {
    const batch = writeBatch(activeDb);
    batch.set(doc(activeDb, 'months', month.monthId), month);
    await batch.commit();
    return true;
  } catch {
    return false;
  }
}

export async function deleteMonthFromFirebase(monthId: string): Promise<boolean> {
  if (isCoreMonthId(monthId)) return false;
  clearPendingDebouncedMonth(monthId);
  if (!activeDb) return false;
  try {
    await deleteDoc(doc(activeDb, 'months', monthId));
    return true;
  } catch {
    return false;
  }
}

export async function pushAllMonthsToFirebase(months: MonthRecord[]): Promise<boolean> {
  clearAllPendingDebouncedWrites();
  if (!activeDb) return false;
  try {
    const batch = writeBatch(activeDb);
    for (const month of months) {
      batch.set(doc(activeDb, 'months', month.monthId), month);
    }
    await batch.commit();
    return true;
  } catch {
    return false;
  }
}

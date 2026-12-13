import { deleteApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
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
  enableNetwork,
  FieldPath,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  terminate,
  updateDoc,
  waitForPendingWrites,
  writeBatch,
  type Firestore,
  type FirestoreSettings,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  cloneDefaultRoommates,
  cloneSeedMonths,
  FIXED_OUTGOING_RENT,
  isCoreMonthId,
} from '../data/seedData';
import type {
  AppConfigDoc,
  AuthUserProfile,
  BrowserReminderPrefs,
  DueDateDefaults,
  FirebaseConfigValues,
  Language,
  MonthRecord,
  RoommateProfile,
  SyncState,
} from '../types';
import { getDefaultColorForMemberId } from '../utils/accentColors';
import {
  applyDueDateDefaultsToMonth,
  DEFAULT_BROWSER_REMINDER_PREFS,
  normalizeDueDateDefaults,
} from '../utils/dueDates';

// ============================================================================
// Constants & Schema Paths
// ============================================================================

export const LS_KEYS = {
  MONTHS: 'bp_rs_months_v1',
  LANGUAGE: 'bp_rs_lang_v1',
  ADMIN_EMAILS: 'bp_rs_admin_emails_v1',
  ROOMMATES: 'bp_rs_roommates_v1',
  DUE_DATE_DEFAULTS: 'bp_rs_due_date_defaults_v1',
  BROWSER_REMINDERS: 'bp_rs_browser_reminders_v1',
  NOTIFIED_LOG: 'bp_rs_notified_log_v1',
  FIREBASE_CONFIG: 'bp_rs_firebase_config_v1',
  FIREBASE_DISABLED: 'bp_rs_firebase_disabled_v1',
} as const;

export const DEFAULT_ADMIN_EMAILS: readonly string[] = ['panchandej35@gmail.com'];

const MONTHS_COLLECTION = 'months';
const CONFIG_COLLECTION = 'config';
const CONFIG_DOC_ID = 'app';

export const DEFAULT_FIREBASE_CONFIG: FirebaseConfigValues = {
  apiKey: 'AIzaSyBWU8AhXIdPm4U9HEM_RLhSix9CawcI4eY',
  authDomain: 'gen-lang-client-0067716366.firebaseapp.com',
  projectId: 'gen-lang-client-0067716366',
  storageBucket: 'gen-lang-client-0067716366.firebasestorage.app',
  messagingSenderId: '1028426341683',
  appId: '1:1028426341683:web:847105c38d513317a83246',
  databaseId: 'billtracker',
};

// ============================================================================
// Pure Normalizers & Local Cache Helpers
// ============================================================================

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sortMonthsAsc(months: MonthRecord[]): MonthRecord[] {
  return [...months].sort((a, b) => a.monthId.localeCompare(b.monthId));
}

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

function sanitizePhotoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') ? trimmed : null;
}

/**
 * Strips undefined/transient fields and ensures every MonthRecord written to
 * Firestore adheres to the lean `months/{monthId}` schema.
 */
export function normalizeMonthForFirestore(
  month: MonthRecord,
  defaults: DueDateDefaults = loadLocalDueDateDefaults()
): MonthRecord {
  const withDue = applyDueDateDefaultsToMonth(month, defaults, {
    overwriteExisting: false,
  });
  return {
    monthId: withDue.monthId,
    labelTH: withDue.labelTH,
    labelEN: withDue.labelEN,
    outgoingActual: {
      rent: Number(withDue.outgoingActual.rent) || 0,
      water: Number(withDue.outgoingActual.water) || 0,
      electricity: Number(withDue.outgoingActual.electricity) || 0,
      internet: Number(withDue.outgoingActual.internet) || 0,
    },
    outgoingPaid: {
      rent: Boolean(withDue.outgoingPaid?.rent),
      water: Boolean(withDue.outgoingPaid?.water),
      electricity: Boolean(withDue.outgoingPaid?.electricity),
      internet: Boolean(withDue.outgoingPaid?.internet),
    },
    outgoingDueDates: {
      rent: withDue.outgoingDueDates?.rent ?? '',
      water: withDue.outgoingDueDates?.water ?? '',
      electricity: withDue.outgoingDueDates?.electricity ?? '',
      internet: withDue.outgoingDueDates?.internet ?? '',
    },
    members: withDue.members,
    updatedAt: new Date().toISOString(),
  };
}

function parseMonthDoc(
  docId: string,
  data: Partial<MonthRecord>,
  defaults: DueDateDefaults
): MonthRecord | null {
  if (!data || !data.outgoingActual || !data.members) return null;
  const monthId = data.monthId || docId;
  const base: MonthRecord = {
    monthId,
    labelTH: data.labelTH || docId,
    labelEN: data.labelEN || docId,
    outgoingActual: {
      rent: Number(data.outgoingActual.rent) || 0,
      water: Number(data.outgoingActual.water) || 0,
      electricity: Number(data.outgoingActual.electricity) || 0,
      internet: Number(data.outgoingActual.internet) || 0,
    },
    outgoingPaid: {
      rent: Boolean(data.outgoingPaid?.rent),
      water: Boolean(data.outgoingPaid?.water),
      electricity: Boolean(data.outgoingPaid?.electricity),
      internet: Boolean(data.outgoingPaid?.internet),
    },
    ...(data.outgoingDueDates ? { outgoingDueDates: { ...data.outgoingDueDates } } : {}),
    members: data.members,
    ...(typeof data.updatedAt === 'string' ? { updatedAt: data.updatedAt } : {}),
  };

  const missingDue =
    !base.outgoingDueDates ||
    base.outgoingDueDates.rent === undefined ||
    base.outgoingDueDates.water === undefined ||
    base.outgoingDueDates.electricity === undefined ||
    base.outgoingDueDates.internet === undefined ||
    Object.values(base.members).some((m) => m.dueDate === undefined);

  return missingDue
    ? applyDueDateDefaultsToMonth(base, defaults, { overwriteExisting: false })
    : base;
}

/**
 * Content fingerprint excluding `updatedAt` so server timestamp echoes from our
 * own writes do not cause redundant React re-renders or false remote toasts.
 */
function monthContentSignature(month: MonthRecord): string {
  const { updatedAt: _ignored, ...content } = month;
  return JSON.stringify(content);
}

// Cached core seed lookup (avoids deep-cloning seed months on every snapshot)
let cachedSeedMonthsMap: Map<string, MonthRecord> | null = null;
function getSeedMonthsMap(): Map<string, MonthRecord> {
  if (!cachedSeedMonthsMap) {
    cachedSeedMonthsMap = new Map();
    for (const m of cloneSeedMonths()) {
      cachedSeedMonthsMap.set(m.monthId, m);
    }
  }
  return cachedSeedMonthsMap;
}

export function buildDefaultAppConfig(): AppConfigDoc {
  return {
    roommates: cloneDefaultRoommates(),
    dueDateDefaults: normalizeDueDateDefaults(null),
    adminEmails: [...DEFAULT_ADMIN_EMAILS],
    updatedAt: new Date().toISOString(),
  };
}

// ============================================================================
// Immediate Non-Blocking localStorage Persistence
// ============================================================================

let cachedDueDateDefaults: DueDateDefaults | null = null;
let scheduledLocalMonths: MonthRecord[] | null = null;
let localMonthsSaveTimer: number | null = null;

export function loadLocalDueDateDefaults(): DueDateDefaults {
  if (cachedDueDateDefaults) return cachedDueDateDefaults;
  try {
    const raw = localStorage.getItem(LS_KEYS.DUE_DATE_DEFAULTS);
    if (raw) {
      cachedDueDateDefaults = normalizeDueDateDefaults(JSON.parse(raw));
      return cachedDueDateDefaults;
    }
  } catch {
    // Ignore storage errors
  }
  cachedDueDateDefaults = normalizeDueDateDefaults(null);
  return cachedDueDateDefaults;
}

export function saveLocalDueDateDefaults(defaults: DueDateDefaults): void {
  const normalized = normalizeDueDateDefaults(defaults);
  cachedDueDateDefaults = normalized;
  try {
    localStorage.setItem(LS_KEYS.DUE_DATE_DEFAULTS, JSON.stringify(normalized));
  } catch {
    // Ignore
  }
}

export function loadLocalMonths(): MonthRecord[] {
  const defaults = loadLocalDueDateDefaults();
  try {
    const raw = localStorage.getItem(LS_KEYS.MONTHS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const byId = new Map<string, MonthRecord>();
        for (const item of parsed as Partial<MonthRecord>[]) {
          if (!item?.monthId) continue;
          const clean = parseMonthDoc(item.monthId, item, defaults);
          if (clean) byId.set(clean.monthId, clean);
        }
        // Guarantee core months (Feb-Nov 2026) are always present locally
        let addedMissingCore = false;
        for (const [id, core] of getSeedMonthsMap().entries()) {
          if (!byId.has(id)) {
            byId.set(
              id,
              applyDueDateDefaultsToMonth(core, defaults, { overwriteExisting: false })
            );
            addedMissingCore = true;
          }
        }
        const sorted = sortMonthsAsc(Array.from(byId.values()));
        if (addedMissingCore) {
          saveLocalMonths(sorted);
        }
        return sorted;
      }
    }
  } catch {
    // Fall back safely to seed data if storage is corrupted or unavailable
  }

  const seeded = cloneSeedMonths();
  saveLocalMonths(seeded);
  return seeded;
}

export function saveLocalMonths(months: MonthRecord[]): void {
  if (localMonthsSaveTimer !== null) {
    window.clearTimeout(localMonthsSaveTimer);
    localMonthsSaveTimer = null;
  }
  scheduledLocalMonths = null;
  try {
    localStorage.setItem(LS_KEYS.MONTHS, JSON.stringify(sortMonthsAsc(months)));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function scheduleSaveLocalMonths(months: MonthRecord[], delayMs = 150): void {
  scheduledLocalMonths = months;
  if (localMonthsSaveTimer !== null) {
    window.clearTimeout(localMonthsSaveTimer);
  }
  localMonthsSaveTimer = window.setTimeout(() => {
    localMonthsSaveTimer = null;
    if (scheduledLocalMonths) {
      const toWrite = scheduledLocalMonths;
      scheduledLocalMonths = null;
      try {
        localStorage.setItem(LS_KEYS.MONTHS, JSON.stringify(sortMonthsAsc(toWrite)));
      } catch {
        // Ignore quota errors gracefully
      }
    }
  }, delayMs);
}

export function flushScheduledLocalSave(): void {
  if (localMonthsSaveTimer !== null) {
    window.clearTimeout(localMonthsSaveTimer);
    localMonthsSaveTimer = null;
  }
  if (scheduledLocalMonths) {
    const toWrite = scheduledLocalMonths;
    scheduledLocalMonths = null;
    try {
      localStorage.setItem(LS_KEYS.MONTHS, JSON.stringify(sortMonthsAsc(toWrite)));
    } catch {
      // Ignore quota errors gracefully
    }
  }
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

export function loadLocalAdminEmails(): string[] {
  try {
    const raw = localStorage.getItem(LS_KEYS.ADMIN_EMAILS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const clean = normalizeEmailList(parsed);
        if (clean.length > 0) return clean;
      }
    }
  } catch {
    // Ignore
  }
  return [...DEFAULT_ADMIN_EMAILS];
}

export function saveLocalAdminEmails(emails: string[]): void {
  try {
    localStorage.setItem(LS_KEYS.ADMIN_EMAILS, JSON.stringify(normalizeEmailList(emails)));
  } catch {
    // Ignore
  }
}

export function loadLocalRoommates(): RoommateProfile[] {
  try {
    const raw = localStorage.getItem(LS_KEYS.ROOMMATES);
    if (raw) {
      const parsed = normalizeRoommatesList(JSON.parse(raw));
      if (parsed.length > 0) return parsed;
    }
  } catch {
    // Fall back safely to defaults
  }
  const defaults = cloneDefaultRoommates();
  saveLocalRoommates(defaults);
  return defaults;
}

export function saveLocalRoommates(roommates: RoommateProfile[]): void {
  try {
    localStorage.setItem(
      LS_KEYS.ROOMMATES,
      JSON.stringify(normalizeRoommatesList(roommates))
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
      const lead =
        parsed.leadDays === 1 || parsed.leadDays === 2 || parsed.leadDays === 3
          ? parsed.leadDays
          : DEFAULT_BROWSER_REMINDER_PREFS.leadDays;
      return { enabled: Boolean(parsed.enabled), leadDays: lead };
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

// ============================================================================
// Clean Firebase Singleton Initialization (Default App + Persistent Cache)
// ============================================================================

export function getEnvFirebaseConfig(): FirebaseConfigValues | null {
  try {
    const env = import.meta.env as Record<string, string | undefined>;
    const apiKey = env.VITE_FIREBASE_API_KEY?.trim() || '';
    const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim() || '';
    if (!apiKey || !projectId) return null;
    const rawDatabaseId =
      env.VITE_FIREBASE_DATABASE_ID?.trim() ||
      env.VITE_FIRESTORE_DATABASE_ID?.trim() ||
      '';
    const databaseId =
      rawDatabaseId ||
      (projectId === DEFAULT_FIREBASE_CONFIG.projectId
        ? DEFAULT_FIREBASE_CONFIG.databaseId || ''
        : '');
    return {
      apiKey,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
      projectId,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || `${projectId}.appspot.com`,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
      appId: env.VITE_FIREBASE_APP_ID?.trim() || '',
      ...(databaseId ? { databaseId } : {}),
    };
  } catch {
    return null;
  }
}

export function loadSavedFirebaseConfig(): FirebaseConfigValues | null {
  try {
    const raw = localStorage.getItem(LS_KEYS.FIREBASE_CONFIG);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseConfigValues> & {
      firestoreDatabaseId?: string;
    };
    if (parsed.apiKey?.trim() && parsed.projectId?.trim()) {
      const projectId = parsed.projectId.trim();
      const rawDatabaseId = (
        parsed.databaseId ||
        parsed.firestoreDatabaseId ||
        ''
      ).trim();
      const databaseId =
        rawDatabaseId ||
        (projectId === DEFAULT_FIREBASE_CONFIG.projectId
          ? DEFAULT_FIREBASE_CONFIG.databaseId || ''
          : '');
      return {
        apiKey: parsed.apiKey.trim(),
        authDomain: parsed.authDomain?.trim() || '',
        projectId,
        storageBucket: parsed.storageBucket?.trim() || '',
        messagingSenderId: parsed.messagingSenderId?.trim() || '',
        appId: parsed.appId?.trim() || '',
        ...(databaseId ? { databaseId } : {}),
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

  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && parsed.apiKey && parsed.projectId) {
      const databaseId = String(
        parsed.databaseId || parsed.firestoreDatabaseId || ''
      ).trim();
      return {
        apiKey: String(parsed.apiKey).trim(),
        authDomain: String(parsed.authDomain || '').trim(),
        projectId: String(parsed.projectId).trim(),
        storageBucket: String(parsed.storageBucket || '').trim(),
        messagingSenderId: String(parsed.messagingSenderId || '').trim(),
        appId: String(parsed.appId || '').trim(),
        ...(databaseId ? { databaseId } : {}),
      };
    }
  } catch {
    // Fall through to JS object literal extraction
  }

  const extractField = (key: string): string => {
    const pattern = new RegExp(`["']?${key}["']?\\s*:\\s*["'\`]([^"'\`]+)["'\`]`, 'i');
    const match = trimmed.match(pattern);
    return match ? match[1].trim() : '';
  };

  const apiKey = extractField('apiKey');
  const projectId = extractField('projectId');
  if (!apiKey || !projectId) return null;

  const databaseId =
    extractField('databaseId') || extractField('firestoreDatabaseId');

  return {
    apiKey,
    authDomain: extractField('authDomain'),
    projectId,
    storageBucket: extractField('storageBucket'),
    messagingSenderId: extractField('messagingSenderId'),
    appId: extractField('appId'),
    ...(databaseId ? { databaseId } : {}),
  };
}

export function getActiveProjectId(): string | null {
  return getActiveFirebaseConfig().config?.projectId ?? null;
}

let singletonApp: FirebaseApp | null = null;
let singletonDb: Firestore | null = null;
let singletonAuth: Auth | null = null;
let activeSubscriptionTeardown: (() => void) | null = null;
let appGeneration = 0;
let useForcedLongPolling = false;

function normalizeDatabaseId(raw?: string): string | undefined {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === '(default)') return undefined;
  return trimmed;
}

function initFirestoreSingleton(
  app: FirebaseApp,
  databaseId?: string,
  forceLongPolling = false
): Firestore {
  const dbId = normalizeDatabaseId(databaseId);

  // In recovery mode (forced long-polling), bypass IndexedDB persistence as well so
  // locked/blocked IndexedDB on strict browsers or multi-tab PCs can never stall sync.
  if (forceLongPolling) {
    const recoverySettings: FirestoreSettings = {
      experimentalForceLongPolling: true,
      experimentalLongPollingOptions: { timeoutSeconds: 30 },
      ignoreUndefinedProperties: true,
      localCache: memoryLocalCache(),
    };
    try {
      return dbId
        ? initializeFirestore(app, recoverySettings, dbId)
        : initializeFirestore(app, recoverySettings);
    } catch {
      return dbId ? getFirestore(app, dbId) : getFirestore(app);
    }
  }

  const transportSettings: FirestoreSettings = {
    experimentalAutoDetectLongPolling: true,
    ignoreUndefinedProperties: true,
  };

  try {
    const persistentSettings: FirestoreSettings = {
      ...transportSettings,
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    };
    return dbId
      ? initializeFirestore(app, persistentSettings, dbId)
      : initializeFirestore(app, persistentSettings);
  } catch {
    try {
      const memorySettings: FirestoreSettings = {
        ...transportSettings,
        localCache: memoryLocalCache(),
      };
      return dbId
        ? initializeFirestore(app, memorySettings, dbId)
        : initializeFirestore(app, memorySettings);
    } catch {
      return dbId ? getFirestore(app, dbId) : getFirestore(app);
    }
  }
}

function initAuthSingleton(app: FirebaseApp): Auth | null {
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

function getFirebaseServices(): {
  app: FirebaseApp;
  db: Firestore;
  auth: Auth | null;
} | null {
  const { config } = getActiveFirebaseConfig();
  if (!config) return null;

  if (singletonApp && singletonDb) {
    if (!singletonAuth) {
      singletonAuth = initAuthSingleton(singletonApp);
    }
    return { app: singletonApp, db: singletonDb, auth: singletonAuth };
  }

  const authDomain = config.authDomain?.trim() || `${config.projectId}.firebaseapp.com`;
  const appName = appGeneration === 0 ? '[DEFAULT]' : `billstrack-${appGeneration}`;
  const existing = getApps().find((a) => a.name === appName);

  const firebaseOptions = {
    apiKey: config.apiKey,
    authDomain,
    projectId: config.projectId,
    storageBucket: config.storageBucket || undefined,
    messagingSenderId: config.messagingSenderId || undefined,
    appId: config.appId || undefined,
  };

  const app =
    existing ??
    (appGeneration === 0
      ? initializeApp(firebaseOptions)
      : initializeApp(firebaseOptions, appName));

  const db = initFirestoreSingleton(app, config.databaseId, useForcedLongPolling);
  const auth = initAuthSingleton(app);

  singletonApp = app;
  singletonDb = db;
  singletonAuth = auth;

  return { app, db, auth };
}

/**
 * Cleanly resets the active Firebase client when the user updates or disconnects
 * their custom firebaseConfig in Settings. Unsubscribes active listeners and
 * terminates Firestore BEFORE deleting the app so IndexedDB locks never stall.
 */
export async function resetFirebaseClient(options?: {
  forceLongPolling?: boolean;
}): Promise<void> {
  if (activeSubscriptionTeardown) {
    try {
      activeSubscriptionTeardown();
    } catch {
      // Ignore listener teardown errors
    }
    activeSubscriptionTeardown = null;
  }

  clearAllPendingDebouncedWrites();
  useForcedLongPolling = Boolean(options?.forceLongPolling);

  const dbToTerminate = singletonDb;
  const appToDelete = singletonApp;
  singletonDb = null;
  singletonAuth = null;
  singletonApp = null;
  appGeneration += 1;

  if (dbToTerminate) {
    try {
      await terminate(dbToTerminate);
    } catch {
      // Ignore terminate errors if already shut down
    }
  }

  if (appToDelete) {
    try {
      await deleteApp(appToDelete);
    } catch {
      // Ignore cleanup errors
    }
  }
  for (const app of getApps()) {
    try {
      await deleteApp(app);
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Eagerly initializes the Firebase singleton & persistent IndexedDB cache before
 * React renders so connection setup overlaps with initial UI mount.
 */
export function warmUpFirebase(): void {
  try {
    getFirebaseServices();
  } catch {
    // Non-fatal: app boots cleanly from localStorage if Firebase init fails
  }
}

// ============================================================================
// Write Error Reporting & Optimistic Echo Tracking
// ============================================================================

let writeErrorHandler: ((message: string) => void) | null = null;

export function setFirebaseWriteErrorHandler(
  handler: ((message: string) => void) | null
): void {
  writeErrorHandler = handler;
}

function reportWriteError(err: unknown): void {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err || 'Sync write failed');
  writeErrorHandler?.(code ? `${code}: ${msg}` : msg);
}

const optimisticSignatureByMonth = new Map<string, string>();
const inFlightWriteCountByMonth = new Map<string, number>();

export function registerOptimisticMonth(month: MonthRecord): void {
  optimisticSignatureByMonth.set(month.monthId, monthContentSignature(month));
}

function beginMonthWrite(monthId: string): void {
  inFlightWriteCountByMonth.set(
    monthId,
    (inFlightWriteCountByMonth.get(monthId) ?? 0) + 1
  );
}

function endMonthWrite(monthId: string): void {
  const prev = inFlightWriteCountByMonth.get(monthId) ?? 0;
  if (prev <= 1) {
    inFlightWriteCountByMonth.delete(monthId);
  } else {
    inFlightWriteCountByMonth.set(monthId, prev - 1);
  }
}

// ============================================================================
// Real-Time Firestore Subscriptions (Single Source of Truth)
// ============================================================================

export interface FirebaseSubscriptionCallbacks {
  localMonthsFallback: MonthRecord[];
  onMonthsUpdate: (months: MonthRecord[]) => void;
  onSyncStateChange: (state: SyncState) => void;
  onAuthUserChange: (user: AuthUserProfile | null) => void;
  onConfigUpdate: (config: {
    adminEmails: string[];
    roommates: RoommateProfile[];
    dueDateDefaults: DueDateDefaults;
    loadedFromCloud: boolean;
  }) => void;
  onRemoteUpdate?: () => void;
}

// ============================================================================
// Firestore REST Decoder (Fallback when PC firewall/antivirus blocks WebChannel)
// ============================================================================

interface FirestoreRestValue {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string | number;
  doubleValue?: number;
  timestampValue?: string;
  stringValue?: string;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
}

interface FirestoreRestDocument {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
}

function decodeFirestoreRestValue(val: FirestoreRestValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    return (val.arrayValue?.values ?? []).map((item) => decodeFirestoreRestValue(item));
  }
  if ('mapValue' in val) {
    return decodeFirestoreRestFields(val.mapValue?.fields);
  }
  return undefined;
}

function decodeFirestoreRestFields(
  fields?: Record<string, FirestoreRestValue>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreRestValue(v);
  }
  return out;
}

function extractDocIdFromRestName(name?: string): string {
  if (!name) return '';
  const idx = name.lastIndexOf('/');
  return idx >= 0 ? name.slice(idx + 1) : name;
}

export function subscribeToFirebaseSync(
  callbacks: FirebaseSubscriptionCallbacks
): Unsubscribe {
  const { config, source } = getActiveFirebaseConfig();
  if (!config || source === 'none') {
    callbacks.onSyncStateChange({
      mode: 'local',
      source: 'none',
      fromCache: true,
      isSyncing: false,
    });
    callbacks.onAuthUserChange(null);
    callbacks.onConfigUpdate({
      adminEmails: loadLocalAdminEmails(),
      roommates: loadLocalRoommates(),
      dueDateDefaults: loadLocalDueDateDefaults(),
      loadedFromCloud: true,
    });
    return () => {};
  }

  callbacks.onSyncStateChange({
    mode: 'connecting',
    source,
    fromCache: true,
    isSyncing: false,
  });

  let db: Firestore;
  let auth: Auth | null;
  try {
    const services = getFirebaseServices();
    if (!services) {
      callbacks.onSyncStateChange({
        mode: 'local',
        source: 'none',
        fromCache: true,
        isSyncing: false,
      });
      callbacks.onAuthUserChange(null);
      return () => {};
    }
    db = services.db;
    auth = services.auth;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to initialize Firebase';
    console.warn('[BillsTrack Sync] Firebase init failed:', message);
    callbacks.onSyncStateChange({ mode: 'error', source, errorMessage: message });
    callbacks.onAuthUserChange(null);
    return () => {};
  }

  let lastFromCache = true;
  let lastHasPendingWrites = false;
  let lastSyncedAt: number | undefined;
  let hasEverReachedServer = false;
  let hadPermissionError = false;
  let hasRetriedAfterAuth = false;
  let restFallbackActive = false;
  let disposed = false;
  let diagnosticTimerId: number | null = null;
  let fallbackTimerId: number | null = null;
  let restPollIntervalId: number | null = null;
  let probeAbortController: AbortController | null = null;
  let activeSubUnsub: Unsubscribe | null = null;

  const clearDiagnosticTimers = () => {
    if (diagnosticTimerId !== null) {
      window.clearTimeout(diagnosticTimerId);
      diagnosticTimerId = null;
    }
    if (fallbackTimerId !== null) {
      window.clearTimeout(fallbackTimerId);
      fallbackTimerId = null;
    }
    if (probeAbortController) {
      probeAbortController.abort();
      probeAbortController = null;
    }
  };

  const clearRestPolling = () => {
    if (restPollIntervalId !== null) {
      window.clearInterval(restPollIntervalId);
      restPollIntervalId = null;
    }
    restFallbackActive = false;
  };

  const emitSyncState = (fromCache: boolean, hasPendingWrites: boolean) => {
    if (disposed) return;
    if (!fromCache) {
      hasEverReachedServer = true;
      clearDiagnosticTimers();
      if (!hasPendingWrites) {
        lastSyncedAt = Date.now();
      }
    }
    lastFromCache = fromCache;
    lastHasPendingWrites = hasPendingWrites;
    callbacks.onSyncStateChange({
      mode: hasEverReachedServer || !fromCache ? 'live' : 'connecting',
      source,
      fromCache,
      isSyncing: hasPendingWrites,
      lastSyncedAt,
    });
  };

  // 1. Live subscription to `months/{monthId}`
  const monthsById = new Map<string, MonthRecord>();
  const emittedSigById = new Map<string, string>();
  for (const m of callbacks.localMonthsFallback) {
    monthsById.set(m.monthId, m);
    emittedSigById.set(m.monthId, monthContentSignature(m));
  }

  let hasReceivedFirstMonthsSnapshot = false;
  let lastConfigSig = '';

  const applyConfigData = (
    data: Partial<AppConfigDoc> | null,
    isFromServer: boolean,
    hasPendingWrites: boolean
  ) => {
    if (disposed) return;
    if (!data) {
      callbacks.onConfigUpdate({
        adminEmails: loadLocalAdminEmails(),
        roommates: loadLocalRoommates(),
        dueDateDefaults: loadLocalDueDateDefaults(),
        loadedFromCloud: true,
      });
      return;
    }

    const adminEmails =
      Array.isArray(data.adminEmails) && data.adminEmails.length > 0
        ? normalizeEmailList(data.adminEmails.map(String))
        : [...DEFAULT_ADMIN_EMAILS];
    const cloudRoommates = normalizeRoommatesList(data.roommates);
    const roommates =
      cloudRoommates.length > 0 ? cloudRoommates : loadLocalRoommates();
    const dueDateDefaults = data.dueDateDefaults
      ? normalizeDueDateDefaults(data.dueDateDefaults)
      : loadLocalDueDateDefaults();

    const sig = JSON.stringify({
      adminEmails,
      roommates,
      dueDateDefaults,
    });
    if (sig === lastConfigSig) return;

    const isRemoteConfigUpdate =
      lastConfigSig !== '' && isFromServer && !hasPendingWrites;
    lastConfigSig = sig;

    saveLocalAdminEmails(adminEmails);
    saveLocalRoommates(roommates);
    saveLocalDueDateDefaults(dueDateDefaults);

    callbacks.onConfigUpdate({
      adminEmails,
      roommates,
      dueDateDefaults,
      loadedFromCloud: true,
    });

    if (isRemoteConfigUpdate) {
      callbacks.onRemoteUpdate?.();
    }
  };

  const applyFullMonthsListFromServer = (
    rawDocs: Array<{ id: string; data: Partial<MonthRecord> }>,
    notifyRemoteIfChanged: boolean
  ) => {
    if (disposed || rawDocs.length === 0) return;

    const defaults = loadLocalDueDateDefaults();
    let didAnyMonthChange = false;
    let hasGenuineRemoteChange = false;
    const seenIds = new Set<string>();

    for (const item of rawDocs) {
      const monthId = item.data?.monthId || item.id;
      seenIds.add(monthId);

      const pendingPatch = pendingDebouncedPatches.get(monthId);
      if (pendingPatch) {
        const pendingSig = monthContentSignature(pendingPatch.fallbackMonth);
        monthsById.set(monthId, pendingPatch.fallbackMonth);
        emittedSigById.set(monthId, pendingSig);
        continue;
      }

      const parsed = parseMonthDoc(item.id, item.data, defaults);
      if (!parsed) continue;

      const sig = monthContentSignature(parsed);
      if (emittedSigById.get(monthId) !== sig) {
        const matchesOwnOptimistic = optimisticSignatureByMonth.get(monthId) === sig;
        monthsById.set(monthId, parsed);
        emittedSigById.set(monthId, sig);
        didAnyMonthChange = true;
        if (notifyRemoteIfChanged && !matchesOwnOptimistic) {
          hasGenuineRemoteChange = true;
        }
      }
    }

    for (const existingId of Array.from(monthsById.keys())) {
      if (!seenIds.has(existingId) && !isCoreMonthId(existingId)) {
        monthsById.delete(existingId);
        emittedSigById.delete(existingId);
        didAnyMonthChange = true;
      }
    }
    for (const [coreId, coreSeed] of getSeedMonthsMap().entries()) {
      if (!monthsById.has(coreId)) {
        const withDue = applyDueDateDefaultsToMonth(coreSeed, defaults, {
          overwriteExisting: false,
        });
        monthsById.set(coreId, withDue);
        emittedSigById.set(coreId, monthContentSignature(withDue));
        didAnyMonthChange = true;
      }
    }

    hasReceivedFirstMonthsSnapshot = true;

    if (didAnyMonthChange && monthsById.size > 0) {
      const sorted = sortMonthsAsc(Array.from(monthsById.values()));
      scheduleSaveLocalMonths(sorted);
      callbacks.onMonthsUpdate(sorted);
      if (hasGenuineRemoteChange) {
        callbacks.onRemoteUpdate?.();
      }
    }
  };

  const unsubMonths = onSnapshot(
    collection(db, MONTHS_COLLECTION),
    { includeMetadataChanges: true },
    (snapshot) => {
      const { fromCache, hasPendingWrites } = snapshot.metadata;
      if (!fromCache && restFallbackActive) {
        // Real-time stream came alive on its own — stop REST polling immediately
        clearRestPolling();
      }
      emitSyncState(fromCache, hasPendingWrites);

      if (snapshot.empty) {
        return;
      }

      const defaults = loadLocalDueDateDefaults();
      const isInitial = !hasReceivedFirstMonthsSnapshot;
      const changes = isInitial ? null : snapshot.docChanges();
      const entries = isInitial
        ? snapshot.docs.map((docSnap) => ({ type: 'added' as const, doc: docSnap }))
        : (changes ?? []).map((change) => ({ type: change.type, doc: change.doc }));

      // Metadata-only snapshot (no data changes) -> exit immediately
      if (!isInitial && entries.length === 0) {
        return;
      }

      let didAnyMonthChange = false;
      let hasGenuineRemoteChange = false;
      const initialDocIds = isInitial ? new Set<string>() : null;

      for (const entry of entries) {
        const docSnap = entry.doc;
        const rawData = docSnap.data() as Partial<MonthRecord>;
        const monthId = rawData?.monthId || docSnap.id;

        if (entry.type === 'removed') {
          if (!isCoreMonthId(monthId) && monthsById.has(monthId)) {
            monthsById.delete(monthId);
            emittedSigById.delete(monthId);
            optimisticSignatureByMonth.delete(monthId);
            didAnyMonthChange = true;
            if (!isInitial && !fromCache && !hasPendingWrites) {
              hasGenuineRemoteChange = true;
            }
          }
          continue;
        }

        if (initialDocIds) {
          initialDocIds.add(monthId);
        }

        // Preserve queued optimistic typing edits until their debounced patch flushes
        const pendingPatch = pendingDebouncedPatches.get(monthId);
        if (pendingPatch) {
          const pendingSig = monthContentSignature(pendingPatch.fallbackMonth);
          monthsById.set(monthId, pendingPatch.fallbackMonth);
          emittedSigById.set(monthId, pendingSig);
          continue;
        }

        const parsed = parseMonthDoc(docSnap.id, rawData, defaults);
        if (!parsed) continue;

        const sig = monthContentSignature(parsed);

        // Own local-write echo: keep internal map aligned silently without redundant React render
        if (
          !isInitial &&
          (hasPendingWrites || (inFlightWriteCountByMonth.get(monthId) ?? 0) > 0) &&
          optimisticSignatureByMonth.get(monthId) === sig
        ) {
          monthsById.set(monthId, parsed);
          emittedSigById.set(monthId, sig);
          continue;
        }

        if (emittedSigById.get(monthId) !== sig) {
          const matchesOwnOptimistic = optimisticSignatureByMonth.get(monthId) === sig;
          monthsById.set(monthId, parsed);
          emittedSigById.set(monthId, sig);
          didAnyMonthChange = true;
          if (!isInitial && !fromCache && !hasPendingWrites && !matchesOwnOptimistic) {
            hasGenuineRemoteChange = true;
          }
        }
      }

      // On initial snapshot, prune deleted non-core months and guarantee core Feb–Nov stay readable in memory
      if (isInitial && initialDocIds) {
        for (const existingId of Array.from(monthsById.keys())) {
          if (!initialDocIds.has(existingId) && !isCoreMonthId(existingId)) {
            monthsById.delete(existingId);
            emittedSigById.delete(existingId);
            didAnyMonthChange = true;
          }
        }
        for (const [coreId, coreSeed] of getSeedMonthsMap().entries()) {
          if (!monthsById.has(coreId)) {
            const withDue = applyDueDateDefaultsToMonth(coreSeed, defaults, {
              overwriteExisting: false,
            });
            monthsById.set(coreId, withDue);
            emittedSigById.set(coreId, monthContentSignature(withDue));
            didAnyMonthChange = true;
          }
        }
      }

      hasReceivedFirstMonthsSnapshot = true;

      if (didAnyMonthChange && monthsById.size > 0) {
        const sorted = sortMonthsAsc(Array.from(monthsById.values()));
        scheduleSaveLocalMonths(sorted);
        callbacks.onMonthsUpdate(sorted);
        if (hasGenuineRemoteChange) {
          callbacks.onRemoteUpdate?.();
        }
      }
    },
    (error) => {
      console.warn('[BillsTrack Sync] months listener error:', error?.code, error?.message);
      clearDiagnosticTimers();
      const isPermErr =
        error?.code === 'permission-denied' ||
        error?.code === 'unauthenticated' ||
        /permission/i.test(error?.message || '');
      if (isPermErr) {
        hadPermissionError = true;
        callbacks.onSyncStateChange({
          mode: 'error',
          source,
          errorMessage:
            'Firestore permission denied — check Security Rules in Firebase Console or sign in with Google.',
          fromCache: lastFromCache,
          isSyncing: lastHasPendingWrites,
          lastSyncedAt,
        });
        return;
      }

      // Non-permission SDK failure (e.g. IndexedDB lock, failed-precondition, unavailable,
      // or PC firewall blocking WebChannel) -> run diagnostic & automatic transport/REST recovery.
      if (!disposed && !restFallbackActive) {
        void runConnectionDiagnostic();
        return;
      }

      callbacks.onSyncStateChange({
        mode: 'error',
        source,
        errorMessage: error?.message || 'Firestore connection error',
        fromCache: lastFromCache,
        isSyncing: lastHasPendingWrites,
        lastSyncedAt,
      });
    }
  );

  // 2. Live subscription to consolidated `config/app`
  const unsubConfig = onSnapshot(
    doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID),
    { includeMetadataChanges: true },
    (docSnap) => {
      applyConfigData(
        docSnap.exists() ? (docSnap.data() as Partial<AppConfigDoc>) : null,
        !docSnap.metadata.fromCache,
        docSnap.metadata.hasPendingWrites
      );
    },
    () => {
      applyConfigData(null, false, false);
    }
  );

  const buildAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    if (auth?.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      } catch {
        // Proceed unauthenticated (public read rules)
      }
    }
    return headers;
  };

  // HTTPS REST sync fallback: only activated if a PC's firewall/antivirus/proxy blocks
  // Firestore's real-time WebChannel streaming even after forced long-polling fallback.
  const syncOnceViaRest = async (isPollingRefresh: boolean): Promise<boolean> => {
    if (disposed) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

    const effectiveDbId = normalizeDatabaseId(config.databaseId) ?? '(default)';
    const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.projectId
    )}/databases/${encodeURIComponent(effectiveDbId)}/documents`;
    const apiKeyParam = `key=${encodeURIComponent(config.apiKey)}`;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);
    try {
      const headers = await buildAuthHeaders();
      const [configRes, monthsRes] = await Promise.all([
        fetch(`${baseUrl}/${CONFIG_COLLECTION}/${CONFIG_DOC_ID}?${apiKeyParam}`, {
          method: 'GET',
          headers,
          signal: controller.signal,
        }),
        fetch(`${baseUrl}/${MONTHS_COLLECTION}?pageSize=100&${apiKeyParam}`, {
          method: 'GET',
          headers,
          signal: controller.signal,
        }),
      ]);

      if (disposed) return false;

      if (monthsRes.status === 403 || configRes.status === 403) {
        hadPermissionError = true;
        return false;
      }

      if (configRes.ok) {
        const cfgDoc = (await configRes.json()) as FirestoreRestDocument;
        const decodedCfg = decodeFirestoreRestFields(
          cfgDoc.fields
        ) as Partial<AppConfigDoc>;
        applyConfigData(decodedCfg, true, false);
      }

      if (monthsRes.ok) {
        const collected: Array<{ id: string; data: Partial<MonthRecord> }> = [];
        let page = (await monthsRes.json()) as {
          documents?: FirestoreRestDocument[];
          nextPageToken?: string;
        };

        for (const d of page.documents ?? []) {
          const id = extractDocIdFromRestName(d.name);
          if (id) {
            collected.push({
              id,
              data: decodeFirestoreRestFields(d.fields) as Partial<MonthRecord>,
            });
          }
        }

        // Follow pagination safely if there are >100 months
        let pageGuard = 0;
        while (page.nextPageToken && pageGuard < 5 && !disposed) {
          pageGuard += 1;
          const nextRes = await fetch(
            `${baseUrl}/${MONTHS_COLLECTION}?pageSize=100&pageToken=${encodeURIComponent(
              page.nextPageToken
            )}&${apiKeyParam}`,
            { method: 'GET', headers, signal: controller.signal }
          );
          if (!nextRes.ok) break;
          page = (await nextRes.json()) as {
            documents?: FirestoreRestDocument[];
            nextPageToken?: string;
          };
          for (const d of page.documents ?? []) {
            const id = extractDocIdFromRestName(d.name);
            if (id) {
              collected.push({
                id,
                data: decodeFirestoreRestFields(d.fields) as Partial<MonthRecord>,
              });
            }
          }
        }

        applyFullMonthsListFromServer(collected, isPollingRefresh);
        emitSyncState(false, false);
        return true;
      }

      return false;
    } catch {
      return false;
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const activateRestFallback = async (): Promise<boolean> => {
    if (disposed) return false;
    const ok = await syncOnceViaRest(false);
    if (!ok || disposed) return false;
    restFallbackActive = true;
    if (restPollIntervalId === null) {
      restPollIntervalId = window.setInterval(() => {
        if (disposed || !restFallbackActive) return;
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
          return;
        }
        void syncOnceViaRest(true);
      }, 20000);
    }
    return true;
  };

  // Run a lightweight diagnostic probe ONLY if Firestore hasn't reached the server within 4.5s
  // (6s in forced long-polling mode). Healthy connections reach the server in <1s and cancel this timer.
  const runConnectionDiagnostic = async () => {
    if (disposed || hasEverReachedServer) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      callbacks.onSyncStateChange({
        mode: 'error',
        source,
        errorMessage: 'Offline — working from local cache',
        fromCache: true,
        isSyncing: lastHasPendingWrites,
      });
      return;
    }

    const effectiveDbId = normalizeDatabaseId(config.databaseId) ?? '(default)';
    const probeUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.projectId
    )}/databases/${encodeURIComponent(effectiveDbId)}/documents/${CONFIG_COLLECTION}/${CONFIG_DOC_ID}?key=${encodeURIComponent(
      config.apiKey
    )}`;

    probeAbortController = new AbortController();
    const abortTimeout = window.setTimeout(() => probeAbortController?.abort(), 8000);

    try {
      const headers = await buildAuthHeaders();
      const res = await fetch(probeUrl, {
        method: 'GET',
        headers,
        signal: probeAbortController.signal,
      });

      if (disposed || hasEverReachedServer) return;

      let errMsg = '';
      if (!res.ok) {
        try {
          const body = (await res.json()) as {
            error?: { message?: string; status?: string };
          };
          errMsg = body?.error?.message || body?.error?.status || `HTTP ${res.status}`;
        } catch {
          errMsg = `HTTP ${res.status}`;
        }
      }

      if (res.status === 404 && /database .* does not exist/i.test(errMsg)) {
        console.warn('[BillsTrack Sync] Database not found:', effectiveDbId, errMsg);
        callbacks.onSyncStateChange({
          mode: 'error',
          source,
          errorMessage: `Firestore database "${effectiveDbId}" does not exist in project "${config.projectId}". Create it in Firebase Console or enter your Database ID in Settings.`,
          fromCache: true,
          isSyncing: false,
        });
        return;
      }

      if (res.status === 403 && /has not been used|disabled/i.test(errMsg)) {
        console.warn('[BillsTrack Sync] Firestore API disabled:', errMsg);
        callbacks.onSyncStateChange({
          mode: 'error',
          source,
          errorMessage: `Cloud Firestore API is not enabled for "${config.projectId}". Enable Firestore in Firebase Console.`,
          fromCache: true,
          isSyncing: false,
        });
        return;
      }

      if (res.status === 403) {
        hadPermissionError = true;
        console.warn('[BillsTrack Sync] Permission denied:', errMsg);
        callbacks.onSyncStateChange({
          mode: 'error',
          source,
          errorMessage:
            'Firestore permission denied — check Security Rules in Firebase Console or sign in with Google.',
          fromCache: true,
          isSyncing: false,
        });
        return;
      }

      if (res.status === 400) {
        console.warn('[BillsTrack Sync] Invalid config:', errMsg);
        callbacks.onSyncStateChange({
          mode: 'error',
          source,
          errorMessage: `Invalid Firebase config (${errMsg || 'check apiKey & projectId in Settings'}).`,
          fromCache: true,
          isSyncing: false,
        });
        return;
      }

      // HTTP 200 or 404 "Document not found" confirms the database EXISTS & is reachable!
      // Step 1: If still on default WebChannel/IndexedDB transport, cleanly switch once to
      // forced long-polling + memory cache (fixes Windows AV/proxy & strict IndexedDB PCs).
      if (!useForcedLongPolling) {
        console.warn(
          '[BillsTrack Sync] Switching to forced long-polling + memory cache fallback'
        );
        detachOwnListeners();
        await resetFirebaseClient({ forceLongPolling: true });
        if (!disposed) {
          activeSubUnsub = subscribeToFirebaseSync(callbacks);
        }
        return;
      }

      // Step 2: Forced long-polling stream is ALSO blocked on this PC (e.g. strict firewall/AV),
      // while standard HTTPS REST succeeded above — sync cleanly via Firestore REST polling!
      console.warn(
        '[BillsTrack Sync] Real-time stream blocked; activating HTTPS REST sync fallback'
      );
      const restOk = await activateRestFallback();
      if (restOk || disposed || hasEverReachedServer) return;

      callbacks.onSyncStateChange({
        mode: 'error',
        source,
        errorMessage:
          'Firestore real-time stream timed out — check network/ad-blocker or tap Sync Now.',
        fromCache: true,
        isSyncing: false,
      });
    } catch (probeErr) {
      if (disposed || hasEverReachedServer) return;
      console.warn('[BillsTrack Sync] Probe failed:', probeErr);
      // Network/CORS failure on probe: give SDK a brief grace period, then surface offline/unreachable
      fallbackTimerId = window.setTimeout(() => {
        if (disposed || hasEverReachedServer) return;
        callbacks.onSyncStateChange({
          mode: 'error',
          source,
          errorMessage:
            'Cannot reach Firestore servers — check internet connection or firebaseConfig in Settings.',
          fromCache: true,
          isSyncing: false,
        });
      }, 4500);
    } finally {
      window.clearTimeout(abortTimeout);
      probeAbortController = null;
    }
  };

  diagnosticTimerId = window.setTimeout(
    () => {
      void runConnectionDiagnostic();
    },
    useForcedLongPolling ? 6000 : 4500
  );

  // Automatically recover when a PC reconnects to Wi-Fi / wakes up from sleep
  const handleOnline = () => {
    if (disposed) return;
    if (restFallbackActive) {
      void syncOnceViaRest(true);
      return;
    }
    void enableNetwork(db).catch(() => {});
    if (!hasEverReachedServer) {
      clearDiagnosticTimers();
      diagnosticTimerId = window.setTimeout(() => {
        void runConnectionDiagnostic();
      }, 1500);
    }
  };
  const handleVisibility = () => {
    if (disposed || document.visibilityState !== 'visible') return;
    if (restFallbackActive) {
      void syncOnceViaRest(true);
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }

  // 3. Firebase Auth state listener (runs alongside Firestore without blocking UI)
  let unsubAuth: Unsubscribe | null = null;
  let ownListenersDetached = false;

  const detachOwnListeners = () => {
    if (ownListenersDetached) return;
    ownListenersDetached = true;
    clearDiagnosticTimers();
    clearRestPolling();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
    if (activeSubscriptionTeardown === teardown) {
      activeSubscriptionTeardown = null;
    }
    unsubMonths();
    unsubConfig();
    if (unsubAuth) {
      unsubAuth();
      unsubAuth = null;
    }
  };

  if (auth) {
    try {
      unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
        if (firebaseUser && firebaseUser.email) {
          callbacks.onAuthUserChange({
            uid: firebaseUser.uid,
            email: firebaseUser.email.toLowerCase(),
            displayName:
              firebaseUser.displayName || firebaseUser.email.split('@')[0] || 'User',
            photoURL: sanitizePhotoUrl(firebaseUser.photoURL),
          });
          // If Firestore initially failed with permission-denied before Auth restored,
          // automatically re-attach live listeners now that we have a valid Auth token.
          if (hadPermissionError && !hasRetriedAfterAuth && !disposed) {
            hasRetriedAfterAuth = true;
            hadPermissionError = false;
            detachOwnListeners();
            activeSubUnsub = subscribeToFirebaseSync(callbacks);
          }
        } else {
          callbacks.onAuthUserChange(null);
        }
      });
    } catch {
      callbacks.onAuthUserChange(null);
    }
  } else {
    callbacks.onAuthUserChange(null);
  }

  const teardown = () => {
    if (disposed) return;
    disposed = true;
    detachOwnListeners();
    if (activeSubUnsub) {
      activeSubUnsub();
      activeSubUnsub = null;
    }
  };

  activeSubscriptionTeardown = teardown;
  return teardown;
}

// ============================================================================
// Firebase Auth Actions (Google Sign-In Popup)
// ============================================================================

export async function signInWithGooglePopup(): Promise<{
  user: AuthUserProfile | null;
  errorCode?: string;
  errorMessage?: string;
}> {
  let auth: Auth | null = null;
  try {
    auth = getFirebaseServices()?.auth ?? null;
  } catch (err) {
    return {
      user: null,
      errorCode: 'auth/init-failed',
      errorMessage: err instanceof Error ? err.message : 'Failed to initialize Firebase Auth',
    };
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
  if (!singletonAuth) return;
  try {
    await signOut(singletonAuth);
  } catch {
    // Ignore sign-out errors
  }
}

// ============================================================================
// Consolidated `config/app` Writes
// ============================================================================

async function patchAppConfig(partial: Partial<AppConfigDoc>): Promise<boolean> {
  try {
    const services = getFirebaseServices();
    if (!services) return false;
    await setDoc(
      doc(services.db, CONFIG_COLLECTION, CONFIG_DOC_ID),
      { ...partial, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    return true;
  } catch (err) {
    reportWriteError(err);
    return false;
  }
}

export async function saveAdminEmailsToFirebase(emails: string[]): Promise<boolean> {
  const clean = normalizeEmailList(emails);
  saveLocalAdminEmails(clean);
  return patchAppConfig({ adminEmails: clean });
}

export async function saveRoommatesToFirebase(
  roommates: RoommateProfile[]
): Promise<boolean> {
  const clean = normalizeRoommatesList(roommates);
  saveLocalRoommates(clean);
  return patchAppConfig({ roommates: clean });
}

export async function saveDueDateDefaultsToFirebase(
  defaults: DueDateDefaults
): Promise<boolean> {
  const clean = normalizeDueDateDefaults(defaults);
  saveLocalDueDateDefaults(clean);
  return patchAppConfig({ dueDateDefaults: clean });
}

// ============================================================================
// Targeted Field-Level `months/{monthId}` Writes + Coalesced 250ms Debounce
// ============================================================================

export interface MonthFieldPatch {
  path: string[];
  value: unknown;
}

interface PendingDebouncedPatchEntry {
  timerId: number;
  patchesByKey: Map<string, MonthFieldPatch>;
  fallbackMonth: MonthRecord;
}

const pendingDebouncedPatches = new Map<string, PendingDebouncedPatchEntry>();

function patchKey(path: string[]): string {
  return path.join('\u0000');
}

function clearPendingDebouncedMonth(monthId: string): PendingDebouncedPatchEntry | null {
  const existing = pendingDebouncedPatches.get(monthId) ?? null;
  if (existing) {
    window.clearTimeout(existing.timerId);
    pendingDebouncedPatches.delete(monthId);
  }
  return existing;
}

function clearAllPendingDebouncedWrites(): void {
  for (const entry of pendingDebouncedPatches.values()) {
    window.clearTimeout(entry.timerId);
  }
  pendingDebouncedPatches.clear();
}

async function executeFieldPatches(
  monthId: string,
  patches: MonthFieldPatch[],
  fallbackMonth: MonthRecord
): Promise<boolean> {
  registerOptimisticMonth(fallbackMonth);
  if (patches.length === 0) {
    return saveMonthToFirebase(fallbackMonth);
  }

  let db: Firestore;
  try {
    const services = getFirebaseServices();
    if (!services) return false;
    db = services.db;
  } catch (err) {
    reportWriteError(err);
    return false;
  }

  beginMonthWrite(monthId);
  const docRef = doc(db, MONTHS_COLLECTION, monthId);
  try {
    const [first, ...rest] = patches;
    const moreArgs: unknown[] = [];
    for (const p of rest) {
      moreArgs.push(new FieldPath(...p.path), p.value);
    }
    moreArgs.push(new FieldPath('updatedAt'), new Date().toISOString());
    await updateDoc(docRef, new FieldPath(...first.path), first.value, ...moreArgs);
    return true;
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'permission-denied' || code === 'unauthenticated') {
      reportWriteError(err);
      return false;
    }
    // Fall back cleanly to normalized setDoc merge if doc does not exist yet
    try {
      await setDoc(docRef, normalizeMonthForFirestore(fallbackMonth), { merge: true });
      return true;
    } catch (fallbackErr) {
      reportWriteError(fallbackErr);
      return false;
    }
  } finally {
    endMonthWrite(monthId);
  }
}

export async function patchMonthFieldsInFirebase(
  monthId: string,
  patches: MonthFieldPatch[],
  fallbackMonth: MonthRecord
): Promise<boolean> {
  const queued = clearPendingDebouncedMonth(monthId);
  const merged = new Map<string, MonthFieldPatch>();
  if (queued) {
    for (const [k, v] of queued.patchesByKey.entries()) {
      merged.set(k, v);
    }
  }
  for (const p of patches) {
    merged.set(patchKey(p.path), p);
  }
  return executeFieldPatches(monthId, Array.from(merged.values()), fallbackMonth);
}

export function patchMonthFieldsDebounced(
  monthId: string,
  patches: MonthFieldPatch[],
  fallbackMonth: MonthRecord,
  delayMs = 250
): void {
  registerOptimisticMonth(fallbackMonth);
  const existing = pendingDebouncedPatches.get(monthId);
  const patchesByKey = existing ? existing.patchesByKey : new Map<string, MonthFieldPatch>();
  if (existing) {
    window.clearTimeout(existing.timerId);
  }
  for (const p of patches) {
    patchesByKey.set(patchKey(p.path), p);
  }
  const timerId = window.setTimeout(() => {
    const current = pendingDebouncedPatches.get(monthId);
    if (!current) return;
    pendingDebouncedPatches.delete(monthId);
    void executeFieldPatches(
      monthId,
      Array.from(current.patchesByKey.values()),
      current.fallbackMonth
    );
  }, delayMs);

  pendingDebouncedPatches.set(monthId, {
    timerId,
    patchesByKey,
    fallbackMonth,
  });
}

export function flushPendingMonthWrites(monthId?: string): void {
  if (monthId) {
    const queued = clearPendingDebouncedMonth(monthId);
    if (queued) {
      void executeFieldPatches(
        monthId,
        Array.from(queued.patchesByKey.values()),
        queued.fallbackMonth
      );
    }
    return;
  }

  for (const [id, queued] of Array.from(pendingDebouncedPatches.entries())) {
    window.clearTimeout(queued.timerId);
    pendingDebouncedPatches.delete(id);
    void executeFieldPatches(
      id,
      Array.from(queued.patchesByKey.values()),
      queued.fallbackMonth
    );
  }
}

export async function saveMonthToFirebase(month: MonthRecord): Promise<boolean> {
  clearPendingDebouncedMonth(month.monthId);
  registerOptimisticMonth(month);
  let db: Firestore;
  try {
    const services = getFirebaseServices();
    if (!services) return false;
    db = services.db;
  } catch (err) {
    reportWriteError(err);
    return false;
  }
  beginMonthWrite(month.monthId);
  try {
    await setDoc(doc(db, MONTHS_COLLECTION, month.monthId), normalizeMonthForFirestore(month));
    return true;
  } catch (err) {
    reportWriteError(err);
    return false;
  } finally {
    endMonthWrite(month.monthId);
  }
}

export function saveMonthToFirebaseDebounced(month: MonthRecord, delayMs = 250): void {
  patchMonthFieldsDebounced(month.monthId, [], month, delayMs);
}

export async function deleteMonthFromFirebase(monthId: string): Promise<boolean> {
  if (isCoreMonthId(monthId)) return false;
  clearPendingDebouncedMonth(monthId);
  optimisticSignatureByMonth.delete(monthId);
  let db: Firestore;
  try {
    const services = getFirebaseServices();
    if (!services) return false;
    db = services.db;
  } catch (err) {
    reportWriteError(err);
    return false;
  }
  beginMonthWrite(monthId);
  try {
    await deleteDoc(doc(db, MONTHS_COLLECTION, monthId));
    return true;
  } catch (err) {
    reportWriteError(err);
    return false;
  } finally {
    endMonthWrite(monthId);
  }
}

// ============================================================================
// Explicit Bulk Operations (writeBatch Only for Seed / Bulk Actions)
// ============================================================================

export async function seedInitialMonthsToFirebase(
  months: MonthRecord[],
  options?: { silent?: boolean }
): Promise<boolean> {
  const defaults = loadLocalDueDateDefaults();
  const byId = new Map<string, MonthRecord>();
  for (const [id, core] of getSeedMonthsMap().entries()) {
    byId.set(id, {
      ...core,
      outgoingActual: { ...core.outgoingActual, rent: FIXED_OUTGOING_RENT },
    });
  }
  for (const m of months) {
    byId.set(m.monthId, m);
  }
  return pushAllMonthsToFirebase(
    Array.from(byId.values()).map((m) => normalizeMonthForFirestore(m, defaults)),
    options
  );
}

export async function pushAllMonthsToFirebase(
  months: MonthRecord[],
  options?: { silent?: boolean }
): Promise<boolean> {
  clearAllPendingDebouncedWrites();
  let db: Firestore;
  try {
    const services = getFirebaseServices();
    if (!services) return false;
    db = services.db;
  } catch (err) {
    if (!options?.silent) reportWriteError(err);
    return false;
  }
  const defaults = loadLocalDueDateDefaults();
  const normalizedList = months.map((m) => normalizeMonthForFirestore(m, defaults));
  for (const m of normalizedList) {
    registerOptimisticMonth(m);
    beginMonthWrite(m.monthId);
  }
  try {
    const batch = writeBatch(db);
    for (const month of normalizedList) {
      batch.set(doc(db, MONTHS_COLLECTION, month.monthId), month);
    }
    // Also ensure consolidated `config/app` stays synced when pushing all local data
    batch.set(
      doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID),
      {
        roommates: loadLocalRoommates(),
        dueDateDefaults: defaults,
        adminEmails: loadLocalAdminEmails(),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    await batch.commit();
    return true;
  } catch (err) {
    if (!options?.silent) reportWriteError(err);
    return false;
  } finally {
    for (const m of normalizedList) {
      endMonthWrite(m.monthId);
    }
  }
}

/**
 * Manual, lightweight sync check triggered only when the user taps "Sync Now"
 * in Settings: flushes pending debounced edits, ensures network is enabled, and
 * waits for all pending writes to confirm on the Firestore server.
 */
export async function syncPendingWithCloud(): Promise<boolean> {
  flushPendingMonthWrites();
  flushScheduledLocalSave();
  try {
    const services = getFirebaseServices();
    if (!services) return false;
    await enableNetwork(services.db);
    await waitForPendingWrites(services.db);
    return true;
  } catch (err) {
    reportWriteError(err);
    return false;
  }
}

// ============================================================================
// Lifecycle Flush Only (No Heavy Forced Server Fetches on Tab Switches)
// ============================================================================

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    flushPendingMonthWrites();
    flushScheduledLocalSave();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingMonthWrites();
      flushScheduledLocalSave();
    }
  });
}

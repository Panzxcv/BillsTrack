import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BellOff,
  BellRing,
  CalendarClock,
  Check,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Unplug,
  Users,
  X,
} from 'lucide-react';
import {
  getActiveFirebaseConfig,
  parseAdminEmailsInput,
  parseFirebaseConfigText,
} from '../services/storageSync';
import type {
  AuthUserProfile,
  BrowserReminderPrefs,
  DueDateDefaults,
  FirebaseConfigValues,
  Language,
  MonthRecord,
  SyncState,
} from '../types';
import { BILL_KEYS } from '../utils/calculations';
import { clampDayOfMonth } from '../utils/dueDates';
import { COPY } from '../utils/i18n';

interface SettingsModalProps {
  isOpen: boolean;
  initialTab: 'firebase' | 'admin';
  lang: Language;
  isAdmin: boolean;
  adminEmails: string[];
  authUser: AuthUserProfile | null;
  roommatesCount: number;
  activeMonthMemberCount: number;
  activeMonthLabel: string;
  dueDateDefaults: DueDateDefaults;
  browserPrefs: BrowserReminderPrefs;
  notificationPermission: NotificationPermission | 'unsupported';
  syncState: SyncState;
  months: MonthRecord[];
  onClose: () => void;
  onSaveFirebaseConfig: (config: FirebaseConfigValues) => Promise<void>;
  onDisconnectFirebase: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onSaveAdminEmails: (emails: string[]) => void;
  onSaveDueDateDefaults: (defaults: DueDateDefaults) => void;
  onApplyDueDefaultsCurrentMonth: (defaults: DueDateDefaults) => void;
  onApplyDueDefaultsAllMonths: (defaults: DueDateDefaults) => void;
  onSetAllOutgoingFifthNextMonth: () => void;
  onToggleBrowserReminders: () => void;
  onChangeLeadDays: (days: 1 | 2 | 3) => void;
  onGoogleSignIn: () => void;
  onOpenRoommateManager: () => void;
  onNotify: (msg: string) => void;
}

const EMPTY_FIREBASE_FORM: FirebaseConfigValues = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
  databaseId: '',
};

export function SettingsModal({
  isOpen,
  initialTab,
  lang,
  isAdmin,
  adminEmails,
  authUser,
  roommatesCount,
  activeMonthMemberCount,
  activeMonthLabel,
  dueDateDefaults,
  browserPrefs,
  notificationPermission,
  syncState,
  months,
  onClose,
  onSaveFirebaseConfig,
  onDisconnectFirebase,
  onSyncNow,
  onSaveAdminEmails,
  onSaveDueDateDefaults,
  onApplyDueDefaultsCurrentMonth,
  onApplyDueDefaultsAllMonths,
  onSetAllOutgoingFifthNextMonth,
  onToggleBrowserReminders,
  onChangeLeadDays,
  onGoogleSignIn,
  onOpenRoommateManager,
  onNotify,
}: SettingsModalProps) {
  const t = COPY[lang];
  const [activeTab, setActiveTab] = useState<'firebase' | 'admin'>(initialTab);
  const [syncingNow, setSyncingNow] = useState(false);
  const [savingFirebase, setSavingFirebase] = useState(false);

  // Firebase config form state
  const [pasteText, setPasteText] = useState('');
  const [parseFeedback, setParseFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [firebaseForm, setFirebaseForm] =
    useState<FirebaseConfigValues>(EMPTY_FIREBASE_FORM);

  // Admin Emails whitelist state
  const [adminEmailsText, setAdminEmailsText] = useState('');
  const [adminEmailsError, setAdminEmailsError] = useState('');

  // Due Date Defaults draft state
  const [draftDefaults, setDraftDefaults] = useState<DueDateDefaults>(dueDateDefaults);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(isAdmin ? initialTab : 'admin');
      if (isAdmin) {
        const { config } = getActiveFirebaseConfig();
        setFirebaseForm(
          config
            ? {
                apiKey: config.apiKey || '',
                authDomain: config.authDomain || '',
                projectId: config.projectId || '',
                storageBucket: config.storageBucket || '',
                messagingSenderId: config.messagingSenderId || '',
                appId: config.appId || '',
                databaseId: config.databaseId || '',
              }
            : EMPTY_FIREBASE_FORM
        );
      } else {
        setFirebaseForm(EMPTY_FIREBASE_FORM);
      }
      setPasteText('');
      setParseFeedback(null);
      setAdminEmailsText(adminEmails.join(', '));
      setAdminEmailsError('');
      setDraftDefaults({
        roommateDay: dueDateDefaults.roommateDay,
        outgoingDays: { ...dueDateDefaults.outgoingDays },
      });
    }
  }, [isOpen, isAdmin, initialTab, adminEmails, dueDateDefaults]);

  if (!isOpen) return null;

  const handleParseFirebaseText = () => {
    if (!isAdmin) return;
    const parsed = parseFirebaseConfigText(pasteText);
    if (!parsed) {
      setParseFeedback({ type: 'error', message: t.parseError });
      return;
    }
    setFirebaseForm({
      ...parsed,
      databaseId: parsed.databaseId || '',
    });
    setParseFeedback({ type: 'success', message: t.parseSuccess });
  };

  const handleSaveFirebaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const databaseId = (firebaseForm.databaseId || '').trim();
    const cleaned: FirebaseConfigValues = {
      apiKey: firebaseForm.apiKey.trim(),
      authDomain:
        firebaseForm.authDomain.trim() ||
        (firebaseForm.projectId.trim()
          ? `${firebaseForm.projectId.trim()}.firebaseapp.com`
          : ''),
      projectId: firebaseForm.projectId.trim(),
      storageBucket: firebaseForm.storageBucket.trim(),
      messagingSenderId: firebaseForm.messagingSenderId.trim(),
      appId: firebaseForm.appId.trim(),
      ...(databaseId ? { databaseId } : {}),
    };
    if (!cleaned.apiKey || !cleaned.projectId) {
      setParseFeedback({ type: 'error', message: t.parseError });
      return;
    }
    setSavingFirebase(true);
    setParseFeedback(null);
    await onSaveFirebaseConfig(cleaned);
    setSavingFirebase(false);
  };

  const handleDisconnectClick = async () => {
    if (!isAdmin) return;
    setSavingFirebase(true);
    setParseFeedback(null);
    await onDisconnectFirebase();
    setFirebaseForm(EMPTY_FIREBASE_FORM);
    setPasteText('');
    setSavingFirebase(false);
  };

  const handleAdminEmailsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminEmailsError('');
    const { emails, invalidEntries } = parseAdminEmailsInput(adminEmailsText);
    if (invalidEntries.length > 0) {
      setAdminEmailsError(`${t.adminEmailsInvalid}: ${invalidEntries.join(', ')}`);
      return;
    }
    onSaveAdminEmails(emails);
    setAdminEmailsText(emails.join(', '));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(months, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `billstrack-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(t.exportJsonBtn);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[calc(100vw-1.5rem)] sm:max-w-lg max-h-[82vh] sm:max-h-[88vh] flex flex-col rounded-2xl bg-[#131822] border border-white/[0.1] shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <h2 id="settings-modal-title" className="font-display text-base font-semibold text-zinc-50">
            {t.settingsTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs (Firebase Sync tab visible to Admin only) */}
        {isAdmin && (
          <div className="px-5 pt-3 border-b border-white/[0.08] flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('firebase')}
              className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'firebase'
                  ? 'border-emerald-400 text-emerald-300'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.tabFirebase}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'admin'
                  ? 'border-emerald-400 text-emerald-300'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.tabAdmin}
            </button>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="px-5 py-4 overflow-y-auto space-y-5">
          {isAdmin && activeTab === 'firebase' ? (
            <div className="space-y-4">
              {/* Cloud Sync Status */}
              <div
                className={`rounded-xl px-3.5 py-3 border text-xs flex flex-wrap items-center justify-between gap-2.5 ${
                  syncState.mode === 'live' && !syncState.fromCache
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : syncState.mode === 'error'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    : 'bg-[#0B0E14] border-white/[0.08] text-zinc-300'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {syncState.mode === 'live' && !syncState.fromCache ? (
                    <Cloud className="w-4 h-4 shrink-0" />
                  ) : syncState.mode === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  ) : (
                    <CloudOff className="w-4 h-4 shrink-0 text-zinc-400" />
                  )}
                  <span className="font-medium break-words min-w-0">
                    {syncState.mode === 'live'
                      ? syncState.fromCache
                        ? t.offlineCached
                        : syncState.source === 'env'
                        ? t.firebaseStatusEnv
                        : t.firebaseStatusLive
                      : syncState.mode === 'error'
                      ? syncState.errorMessage || t.syncError
                      : syncState.mode === 'connecting'
                      ? t.connecting
                      : t.firebaseStatusLocal}
                  </span>
                </div>

                {syncState.source !== 'none' && (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {syncState.mode === 'error' && firebaseForm.projectId.trim() && (
                      <a
                        href={`https://console.firebase.google.com/project/${encodeURIComponent(
                          firebaseForm.projectId.trim()
                        )}/firestore`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/30 transition-colors shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.openFirebaseConsole}</span>
                      </a>
                    )}

                    <button
                      type="button"
                      disabled={syncingNow}
                      onClick={async () => {
                        setSyncingNow(true);
                        await onSyncNow();
                        setSyncingNow(false);
                      }}
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[#19202D] border border-white/[0.12] text-[11px] font-medium text-zinc-100 hover:bg-[#222B3B] transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 shrink-0 ${syncingNow ? 'animate-spin' : ''}`}
                      />
                      <span>{t.syncNowBtn}</span>
                    </button>
                  </div>
                )}
              </div>

              <p className="text-xs text-zinc-400 leading-relaxed">{t.firebaseDesc}</p>

              {/* Paste & Auto-Parse firebaseConfig */}
              <div className="rounded-xl bg-[#0B0E14] border border-white/[0.07] p-3.5 space-y-2.5">
                <label className="block text-xs font-medium text-zinc-300">
                  {t.firebasePasteLabel}
                </label>
                <textarea
                  rows={5}
                  value={pasteText}
                  onChange={(e) => {
                    setPasteText(e.target.value);
                    setParseFeedback(null);
                  }}
                  placeholder={t.firebasePastePlaceholder}
                  spellCheck={false}
                  className="w-full rounded-lg bg-[#131822] border border-white/[0.1] p-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleParseFirebaseText}
                    disabled={!pasteText.trim()}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#19202D] border border-white/[0.1] text-xs font-medium text-zinc-200 hover:bg-[#222B3B] transition-colors cursor-pointer disabled:opacity-45"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{t.parseAndFill}</span>
                  </button>

                  {parseFeedback && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs ${
                        parseFeedback.type === 'success'
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {parseFeedback.type === 'success' ? (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{parseFeedback.message}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Editable Firebase API Fields */}
              <form
                onSubmit={handleSaveFirebaseSubmit}
                className="rounded-xl bg-[#0B0E14] border border-white/[0.07] p-3.5 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      apiKey <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.apiKey}
                      onChange={(e) =>
                        setFirebaseForm((prev) => ({ ...prev, apiKey: e.target.value }))
                      }
                      placeholder="AIza..."
                      spellCheck={false}
                      className="w-full h-9 rounded-lg bg-[#131822] border border-white/[0.1] px-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      projectId <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.projectId}
                      onChange={(e) =>
                        setFirebaseForm((prev) => ({
                          ...prev,
                          projectId: e.target.value,
                        }))
                      }
                      placeholder="my-firebase-project"
                      spellCheck={false}
                      className="w-full h-9 rounded-lg bg-[#131822] border border-white/[0.1] px-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      authDomain
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.authDomain}
                      onChange={(e) =>
                        setFirebaseForm((prev) => ({
                          ...prev,
                          authDomain: e.target.value,
                        }))
                      }
                      placeholder="my-project.firebaseapp.com"
                      spellCheck={false}
                      className="w-full h-9 rounded-lg bg-[#131822] border border-white/[0.1] px-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      storageBucket
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.storageBucket}
                      onChange={(e) =>
                        setFirebaseForm((prev) => ({
                          ...prev,
                          storageBucket: e.target.value,
                        }))
                      }
                      placeholder="my-project.firebasestorage.app"
                      spellCheck={false}
                      className="w-full h-9 rounded-lg bg-[#131822] border border-white/[0.1] px-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      messagingSenderId
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.messagingSenderId}
                      onChange={(e) =>
                        setFirebaseForm((prev) => ({
                          ...prev,
                          messagingSenderId: e.target.value,
                        }))
                      }
                      placeholder="123456789012"
                      spellCheck={false}
                      className="w-full h-9 rounded-lg bg-[#131822] border border-white/[0.1] px-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      appId
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.appId}
                      onChange={(e) =>
                        setFirebaseForm((prev) => ({ ...prev, appId: e.target.value }))
                      }
                      placeholder="1:123456789012:web:abcdef..."
                      spellCheck={false}
                      className="w-full h-9 rounded-lg bg-[#131822] border border-white/[0.1] px-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      databaseId{' '}
                      <span className="text-zinc-500 font-normal">
                        ({lang === 'th' ? 'ไม่บังคับ — เว้นว่างเพื่อใช้ (default)' : 'optional — leave blank for (default)'})
                      </span>
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.databaseId || ''}
                      onChange={(e) =>
                        setFirebaseForm((prev) => ({
                          ...prev,
                          databaseId: e.target.value,
                        }))
                      }
                      placeholder="(default)"
                      spellCheck={false}
                      className="w-full h-9 rounded-lg bg-[#131822] border border-white/[0.1] px-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingFirebase}
                    className="h-10 px-4 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    <Cloud className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.saveConnectFirebase}</span>
                  </button>

                  {syncState.source !== 'none' && (
                    <button
                      type="button"
                      disabled={savingFirebase}
                      onClick={() => void handleDisconnectClick()}
                      className="h-10 px-3.5 rounded-xl bg-[#19202D] border border-white/[0.1] text-xs font-medium text-zinc-300 hover:text-rose-300 hover:border-rose-500/35 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <Unplug className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.disconnectFirebase}</span>
                    </button>
                  )}
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
            {/* Roommate Management Shortcut */}
              <div className="rounded-xl bg-[#0B0E14] border border-white/[0.07] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>{t.roommateManagerTitle}</span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {t.roommateRosterSummary(roommatesCount, activeMonthMemberCount)}
                </p>

                {!isAdmin ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2.5">
                    <span className="text-xs text-zinc-400">{t.adminRequiredNote}</span>
                    {!authUser && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onGoogleSignIn();
                        }}
                        className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      >
                        {t.signInGoogle}
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRoommateManager();
                    }}
                    className="h-10 px-4 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{t.editRoommates}</span>
                  </button>
                )}
              </div>

              {/* Authorized Admin Email(s) Whitelist */}
              <form
                onSubmit={handleAdminEmailsSubmit}
                className="rounded-xl bg-[#0B0E14] border border-white/[0.07] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>{t.adminEmailsTitle}</span>
                  </div>
                </div>

                <p className="text-xs text-zinc-400 leading-relaxed">{t.adminEmailsDesc}</p>

                {authUser && (
                  <div className="text-[11px] text-zinc-400 font-mono">
                    {t.signedInAs}: <span className="text-zinc-200">{authUser.email}</span>
                  </div>
                )}

                {!isAdmin ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2.5">
                    <span className="text-xs text-zinc-400">{t.adminRequiredNote}</span>
                    {!authUser && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onGoogleSignIn();
                        }}
                        className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      >
                        {t.signInGoogle}
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <textarea
                      rows={2}
                      value={adminEmailsText}
                      onChange={(e) => {
                        setAdminEmailsText(e.target.value);
                        setAdminEmailsError('');
                      }}
                      placeholder={t.adminEmailsPlaceholder}
                      className="w-full rounded-lg bg-[#131822] border border-white/[0.1] p-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                    />
                    {adminEmailsError && (
                      <p className="text-xs text-rose-400">{adminEmailsError}</p>
                    )}
                    <button
                      type="submit"
                      className="h-10 px-4 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 transition-colors cursor-pointer"
                    >
                      {t.saveAdminEmails}
                    </button>
                  </>
                )}
              </form>

              {/* Default Due Dates (Day of Month) */}
              <div className="rounded-xl bg-[#0B0E14] border border-white/[0.07] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <CalendarClock className="w-4 h-4 text-emerald-400" />
                  <span>{t.dueDateDefaultsTitle}</span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {t.dueDateDefaultsDesc}
                </p>

                {!isAdmin ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2.5">
                    <span className="text-xs text-zinc-400">{t.adminRequiredNote}</span>
                    {!authUser && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onGoogleSignIn();
                        }}
                        className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      >
                        {t.signInGoogle}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">
                        {t.roommateDefaultDayLabel}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={31}
                        value={draftDefaults.roommateDay}
                        onChange={(e) =>
                          setDraftDefaults((prev) => ({
                            ...prev,
                            roommateDay: clampDayOfMonth(Number(e.target.value), 28),
                          }))
                        }
                        className="w-24 h-9 rounded-lg bg-[#131822] border border-white/[0.1] px-3 text-xs font-mono-num text-zinc-100 focus:outline-none focus:border-emerald-500/60"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs text-zinc-400">
                          {t.outgoingDefaultDaysLabel}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDraftDefaults((prev) => ({
                              ...prev,
                              outgoingDays: {
                                rent: 5,
                                water: 5,
                                electricity: 5,
                                internet: 5,
                              },
                            }));
                            onSetAllOutgoingFifthNextMonth();
                          }}
                          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors cursor-pointer"
                        >
                          <CalendarClock className="w-3 h-3 shrink-0" />
                          <span>{t.setAllOutgoingFifthNextMonth}</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {BILL_KEYS.map((billKey) => (
                          <div key={billKey}>
                            <label className="block text-[11px] text-zinc-500 mb-1 truncate">
                              {t.bills[billKey]}
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={31}
                              value={draftDefaults.outgoingDays[billKey]}
                              onChange={(e) =>
                                setDraftDefaults((prev) => ({
                                  ...prev,
                                  outgoingDays: {
                                    ...prev.outgoingDays,
                                    [billKey]: clampDayOfMonth(
                                      Number(e.target.value),
                                      5
                                    ),
                                  },
                                }))
                              }
                              className="w-full h-9 rounded-lg bg-[#131822] border border-white/[0.1] px-2.5 text-xs font-mono-num text-zinc-100 focus:outline-none focus:border-emerald-500/60"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onSaveDueDateDefaults(draftDefaults)}
                        className="h-9 px-3.5 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 transition-colors cursor-pointer"
                      >
                        {t.saveDueDefaultsBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => onApplyDueDefaultsCurrentMonth(draftDefaults)}
                        className="h-9 px-3 rounded-xl bg-[#19202D] border border-white/[0.1] text-xs font-medium text-zinc-200 hover:bg-[#222B3B] transition-colors cursor-pointer"
                      >
                        {t.applyDefaultsCurrentMonth} ({activeMonthLabel})
                      </button>
                      <button
                        type="button"
                        onClick={() => onApplyDueDefaultsAllMonths(draftDefaults)}
                        className="h-9 px-3 rounded-xl bg-[#19202D] border border-white/[0.1] text-xs font-medium text-zinc-200 hover:bg-[#222B3B] transition-colors cursor-pointer"
                      >
                        {t.applyDefaultsAllMonths}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Opt-In Browser Reminders */}
              <div className="rounded-xl bg-[#0B0E14] border border-white/[0.07] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <BellRing className="w-4 h-4 text-emerald-400" />
                  <span>{t.browserRemindersTitle}</span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {t.browserRemindersDesc}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    disabled={notificationPermission === 'unsupported'}
                    onClick={onToggleBrowserReminders}
                    className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                      browserPrefs.enabled && notificationPermission === 'granted'
                        ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25'
                        : 'bg-[#19202D] border border-white/[0.1] text-zinc-100 hover:bg-[#222B3B]'
                    }`}
                  >
                    {browserPrefs.enabled && notificationPermission === 'granted' ? (
                      <>
                        <BellRing className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.disableBrowserReminders}</span>
                      </>
                    ) : (
                      <>
                        <BellOff className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                        <span>{t.enableBrowserReminders}</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-400">
                      {t.reminderLeadTimeLabel}:
                    </span>
                    <div
                      className="inline-flex items-center p-0.5 rounded-lg bg-[#131822] border border-white/[0.08]"
                      role="group"
                      aria-label={t.reminderLeadTimeLabel}
                    >
                      {([1, 2, 3] as const).map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => onChangeLeadDays(days)}
                          className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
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
                </div>

                {notificationPermission === 'denied' && (
                  <p className="text-xs text-rose-300/90">{t.browserRemindersDenied}</p>
                )}
                {notificationPermission === 'unsupported' && (
                  <p className="text-xs text-zinc-500">{t.browserRemindersUnsupported}</p>
                )}
              </div>

              {/* Data Backup */}
              <div className="rounded-xl bg-[#0B0E14] border border-white/[0.07] p-4 space-y-3">
                <div className="text-sm font-semibold text-zinc-100">{t.dataToolsTitle}</div>
                <p className="text-xs text-zinc-400 leading-relaxed">{t.dataToolsDesc}</p>

                <button
                  type="button"
                  onClick={handleExportJson}
                  className="w-full h-10 rounded-xl bg-[#19202D] border border-white/[0.08] text-xs font-medium text-zinc-200 hover:bg-[#222B3B] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.exportJsonBtn}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

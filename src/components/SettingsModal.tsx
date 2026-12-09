import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BellOff,
  BellRing,
  CalendarClock,
  Cloud,
  CloudOff,
  Download,
  KeyRound,
  ShieldCheck,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { parseAdminEmailsInput } from '../services/storageSync';
import type {
  AuthUserProfile,
  BrowserReminderPrefs,
  DueDateDefaults,
  Language,
  MonthRecord,
  SyncState,
} from '../types';
import { BILL_KEYS } from '../utils/calculations';
import { clampDayOfMonth } from '../utils/dueDates';
import { COPY } from '../utils/i18n';

interface SettingsModalProps {
  isOpen: boolean;
  lang: Language;
  isAdmin: boolean;
  currentPin: string;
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
  onPushLocalToFirebase: () => Promise<void>;
  onUpdatePin: (newPin: string) => void;
  onSaveAdminEmails: (emails: string[]) => void;
  onSaveDueDateDefaults: (defaults: DueDateDefaults) => void;
  onApplyDueDefaultsCurrentMonth: (defaults: DueDateDefaults) => void;
  onApplyDueDefaultsAllMonths: (defaults: DueDateDefaults) => void;
  onSetAllOutgoingFifthNextMonth: () => void;
  onToggleBrowserReminders: () => void;
  onChangeLeadDays: (days: 1 | 2 | 3) => void;
  onOpenPinPrompt: () => void;
  onOpenRoommateManager: () => void;
  onNotify: (msg: string) => void;
}

export function SettingsModal({
  isOpen,
  lang,
  isAdmin,
  currentPin,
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
  onPushLocalToFirebase,
  onUpdatePin,
  onSaveAdminEmails,
  onSaveDueDateDefaults,
  onApplyDueDefaultsCurrentMonth,
  onApplyDueDefaultsAllMonths,
  onSetAllOutgoingFifthNextMonth,
  onToggleBrowserReminders,
  onChangeLeadDays,
  onOpenPinPrompt,
  onOpenRoommateManager,
  onNotify,
}: SettingsModalProps) {
  const t = COPY[lang];
  const [pushing, setPushing] = useState(false);

  // Admin Emails whitelist state
  const [adminEmailsText, setAdminEmailsText] = useState('');
  const [adminEmailsError, setAdminEmailsError] = useState('');

  // PIN change state
  const [oldPinInput, setOldPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Due Date Defaults draft state
  const [draftDefaults, setDraftDefaults] = useState<DueDateDefaults>(dueDateDefaults);

  useEffect(() => {
    if (isOpen) {
      setAdminEmailsText(adminEmails.join(', '));
      setAdminEmailsError('');
      setOldPinInput('');
      setNewPinInput('');
      setPinError('');
      setDraftDefaults({
        roommateDay: dueDateDefaults.roommateDay,
        outgoingDays: { ...dueDateDefaults.outgoingDays },
      });
    }
  }, [isOpen, adminEmails, dueDateDefaults]);

  if (!isOpen) return null;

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

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    if (!isAdmin && oldPinInput !== currentPin) {
      setPinError(t.pinCurrentWrong);
      return;
    }
    if (!/^\d{4}$/.test(newPinInput)) {
      setPinError(t.pinInvalidLength);
      return;
    }
    onUpdatePin(newPinInput);
    setOldPinInput('');
    setNewPinInput('');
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

        {/* Scrollable Content */}
        <div className="px-5 py-4 overflow-y-auto space-y-5">
          {/* Cloud Sync Status (config credentials hidden) */}
          <div
            className={`rounded-xl px-3.5 py-3 border text-xs flex flex-wrap items-center justify-between gap-2.5 ${
              syncState.mode === 'live'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : syncState.mode === 'error'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-[#0B0E14] border-white/[0.08] text-zinc-300'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {syncState.mode === 'live' ? (
                <Cloud className="w-4 h-4 shrink-0" />
              ) : syncState.mode === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CloudOff className="w-4 h-4 shrink-0 text-zinc-400" />
              )}
              <span className="font-medium truncate">
                {syncState.mode === 'live'
                  ? syncState.source === 'env'
                    ? t.firebaseStatusEnv
                    : t.firebaseStatusLive
                  : syncState.mode === 'error'
                  ? syncState.errorMessage || t.syncError
                  : t.firebaseStatusLocal}
              </span>
            </div>

            {isAdmin && syncState.mode === 'live' && (
              <button
                type="button"
                disabled={pushing}
                onClick={async () => {
                  setPushing(true);
                  await onPushLocalToFirebase();
                  setPushing(false);
                }}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[#19202D] border border-white/[0.12] text-[11px] font-medium text-zinc-100 hover:bg-[#222B3B] transition-colors shrink-0 cursor-pointer disabled:opacity-50"
              >
                <UploadCloud className="w-3.5 h-3.5 shrink-0" />
                <span>{t.pushLocalToCloud}</span>
              </button>
            )}
          </div>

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
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPinPrompt();
                      }}
                      className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                    >
                      {t.unlockAdmin}
                    </button>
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
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPinPrompt();
                      }}
                      className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                    >
                      {t.unlockAdmin}
                    </button>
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

              {/* Change Admin PIN */}
              <form
                onSubmit={handlePinSubmit}
                className="rounded-xl bg-[#0B0E14] border border-white/[0.07] p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <KeyRound className="w-4 h-4 text-emerald-400" />
                  <span>{t.changePinTitle}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {!isAdmin && (
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">
                        {t.currentPinLabel}
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={oldPinInput}
                        onChange={(e) =>
                          setOldPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder="••••"
                        className="w-full h-10 rounded-lg bg-[#131822] border border-white/[0.1] px-3 text-sm font-mono-num text-zinc-100 focus:outline-none focus:border-emerald-500/60"
                      />
                    </div>
                  )}
                  <div className={isAdmin ? 'sm:col-span-2' : ''}>
                    <label className="block text-xs text-zinc-400 mb-1">
                      {t.newPinLabel}
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={newPinInput}
                      onChange={(e) =>
                        setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder="••••"
                      className="w-full h-10 rounded-lg bg-[#131822] border border-white/[0.1] px-3 text-sm font-mono-num text-zinc-100 focus:outline-none focus:border-emerald-500/60"
                    />
                  </div>
                </div>

                {pinError && <p className="text-xs text-rose-400">{pinError}</p>}

                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#19202D] border border-white/[0.1] text-xs font-semibold text-zinc-100 hover:bg-[#222B3B] transition-colors cursor-pointer"
                >
                  {t.updatePin}
                </button>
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
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPinPrompt();
                      }}
                      className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                    >
                      {t.unlockAdmin}
                    </button>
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
        </div>
      </div>
    </div>
  );
}

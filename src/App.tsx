import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CalendarPlus,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  ExternalLink,
  LayoutDashboard,
  Lock,
  Receipt,
  Users,
  X,
} from 'lucide-react';
import { DueAlertBanner } from './components/DueAlertBanner';
import { Header } from './components/Header';
import { KpiSummary } from './components/KpiSummary';
import { MobileOverviewSummary } from './components/MobileOverviewSummary';
import { MonthTabs } from './components/MonthTabs';
import { NewMonthModal } from './components/NewMonthModal';
import { OutgoingBillsCard } from './components/OutgoingBillsCard';
import { RoommateCard } from './components/RoommateCard';
import { RoommateManagerModal } from './components/RoommateManagerModal';
import { SettingsModal } from './components/SettingsModal';
import { isCoreMonthId } from './data/seedData';
import {
  deleteMonthFromFirebase,
  getActiveProjectId,
  loadBrowserReminderPrefs,
  loadLanguage,
  loadLocalAdminEmails,
  loadLocalDueDateDefaults,
  loadLocalMonths,
  loadLocalRoommates,
  loadNotifiedIdsForDate,
  patchMonthFieldsDebounced,
  patchMonthFieldsInFirebase,
  pushAllMonthsToFirebase,
  registerOptimisticMonth,
  resetFirebaseClient,
  saveAdminEmailsToFirebase,
  saveBrowserReminderPrefs,
  saveDueDateDefaultsToFirebase,
  saveFirebaseConfig,
  saveLanguage,
  saveLocalMonths,
  saveMonthToFirebase,
  saveMonthToFirebaseDebounced,
  saveNotifiedIdsForDate,
  saveRoommatesToFirebase,
  scheduleSaveLocalMonths,
  setFirebaseWriteErrorHandler,
  signInWithGooglePopup,
  signOutFromGoogle,
  sortMonthsAsc,
  subscribeToFirebaseSync,
  syncPendingWithCloud,
  type MonthFieldPatch,
} from './services/storageSync';
import type {
  AuthUserProfile,
  BillKey,
  BrowserReminderPrefs,
  DueDateDefaults,
  FirebaseConfigValues,
  Language,
  MonthRecord,
  ReminderItem,
  RoommateProfile,
  SyncState,
  UtilityBillKey,
} from './types';
import {
  applyAutoSplitUtility,
  BILL_KEYS,
  calcCumulativeSurplus,
  calcMemberSummary,
  calcMonthSummary,
  getOrderedMemberIds,
  recalculateAllUtilitiesForMonth,
} from './utils/calculations';
import {
  applyDueDateDefaultsToMonth,
  buildDateForMonth,
  buildDateForNextMonth,
  buildOutgoingFifthNextMonthDueDates,
  collectReminders,
  downloadIcsReminder,
  formatShortDueDate,
  getTodayIsoDate,
  normalizeDueDateDefaults,
  resolveMonthReminderDate,
} from './utils/dueDates';
import { COPY, formatBaht, getMemberDisplayName, getMonthLabel } from './utils/i18n';

function getNotificationPermissionSafe(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export default function App() {
  // Immediate non-blocking boot from localStorage (single parse, zero loading screen)
  const [initialLocalMonths] = useState<MonthRecord[]>(() => loadLocalMonths());
  const [months, setMonths] = useState<MonthRecord[]>(initialLocalMonths);
  const [selectedMonthId, setSelectedMonthId] = useState<string>(
    () => initialLocalMonths[initialLocalMonths.length - 1]?.monthId ?? '2026-11'
  );

  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [roommates, setRoommates] = useState<RoommateProfile[]>(() =>
    loadLocalRoommates()
  );
  const [dueDateDefaults, setDueDateDefaults] = useState<DueDateDefaults>(() =>
    loadLocalDueDateDefaults()
  );
  const [browserPrefs, setBrowserPrefs] = useState<BrowserReminderPrefs>(() =>
    loadBrowserReminderPrefs()
  );
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getNotificationPermissionSafe());
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileTab, setMobileTab] = useState<'overview' | 'roommates' | 'bills'>(
    'overview'
  );
  const [compactRoommateItems, setCompactRoommateItems] = useState(true);

  // Firebase Auth & Admin Whitelist state
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [adminEmails, setAdminEmails] = useState<string[]>(() => loadLocalAdminEmails());
  const [settingsSynced, setSettingsSynced] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<{ code: string; message: string } | null>(null);
  const autoClaimInFlightRef = useRef(false);

  // Firebase sync state
  const [syncState, setSyncState] = useState<SyncState>({
    mode: 'local',
    source: 'none',
  });
  const [firebaseTrigger, setFirebaseTrigger] = useState(0);
  const monthsRef = useRef(months);
  monthsRef.current = months;

  // Modals & Toast
  const [newMonthModalOpen, setNewMonthModalOpen] = useState(false);
  const [roommateManagerOpen, setRoommateManagerOpen] = useState(false);
  const [settingsModal, setSettingsModal] = useState<{
    open: boolean;
    initialTab: 'firebase' | 'admin';
  }>({ open: false, initialTab: 'firebase' });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const t = COPY[lang];

  useEffect(() => {
    document.title = t.appTitle;
  }, [t.appTitle]);

  const isAdmin = useMemo(() => {
    if (!authUser?.email) return false;
    return adminEmails.includes(authUser.email.toLowerCase());
  }, [authUser, adminEmails]);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  const langRef = useRef(lang);
  langRef.current = lang;
  const lastRemoteToastAtRef = useRef(0);

  // Live multi-device Firebase Firestore subscription (single source of truth; non-blocking localStorage boot)
  useEffect(() => {
    let active = true;
    setSettingsSynced(false);

    setFirebaseWriteErrorHandler((reason) => {
      if (!active) return;
      setSyncState((prev) => ({
        ...prev,
        mode: 'error',
        errorMessage: reason,
        isSyncing: false,
      }));
      notify(COPY[langRef.current].syncWriteFailedToast(reason));
    });

    const unsubscribe = subscribeToFirebaseSync({
      localMonthsFallback: monthsRef.current,
      onMonthsUpdate: (remoteMonths) => {
        if (!active) return;
        setMonths(remoteMonths);
        setSelectedMonthId((prev) =>
          remoteMonths.some((m) => m.monthId === prev)
            ? prev
            : remoteMonths[remoteMonths.length - 1]?.monthId ?? prev
        );
      },
      onSyncStateChange: (nextSync) => {
        if (!active) return;
        setSyncState(nextSync);
      },
      onAuthUserChange: (nextUser) => {
        if (!active) return;
        setAuthUser(nextUser);
      },
      onConfigUpdate: ({
        adminEmails: nextEmails,
        roommates: nextRoommates,
        dueDateDefaults: nextDueDefaults,
        loadedFromCloud,
      }) => {
        if (!active) return;
        setAdminEmails(nextEmails);
        setRoommates(nextRoommates);
        setDueDateDefaults(nextDueDefaults);
        if (loadedFromCloud) {
          setSettingsSynced(true);
        }
      },
      onRemoteUpdate: () => {
        if (!active) return;
        const now = Date.now();
        if (now - lastRemoteToastAtRef.current >= 4000) {
          lastRemoteToastAtRef.current = now;
          notify(COPY[langRef.current].remoteUpdatedToast);
        }
      },
    });

    return () => {
      active = false;
      setFirebaseWriteErrorHandler(null);
      unsubscribe();
    };
  }, [firebaseTrigger, notify]);

  // Auto-claim first Google account as Admin if no Admin Email has been configured yet
  useEffect(() => {
    if (!settingsSynced || !authUser?.email) return;
    if (adminEmails.length > 0 || autoClaimInFlightRef.current) return;

    autoClaimInFlightRef.current = true;
    const claimedEmail = authUser.email.toLowerCase();
    const nextList = [claimedEmail];
    setAdminEmails(nextList);
    void saveAdminEmailsToFirebase(nextList).finally(() => {
      autoClaimInFlightRef.current = false;
    });
    notify(COPY[lang].googleAuthClaimedAdmin(claimedEmail));
  }, [settingsSynced, authUser, adminEmails, lang, notify]);

  // Keep selectedMonthId valid if months change
  const activeMonth = useMemo(() => {
    return (
      months.find((m) => m.monthId === selectedMonthId) ??
      months[months.length - 1] ??
      null
    );
  }, [months, selectedMonthId]);

  const monthSummary = useMemo(
    () => (activeMonth ? calcMonthSummary(activeMonth) : null),
    [activeMonth]
  );

  const cumulativeSurplus = useMemo(() => calcCumulativeSurplus(months), [months]);

  // Payment reminders across all months (overdue, due within 3 days, upcoming)
  const reminders = useMemo(
    () =>
      collectReminders(
        months,
        roommates,
        { th: COPY.th.bills, en: COPY.en.bills },
        getMemberDisplayName
      ),
    [months, roommates]
  );

  const overdueReminders = useMemo(
    () => reminders.filter((r) => r.status === 'overdue'),
    [reminders]
  );
  const dueSoonReminders = useMemo(
    () => reminders.filter((r) => r.status === 'due_soon'),
    [reminders]
  );
  const urgentReminderCount = overdueReminders.length + dueSoonReminders.length;

  // Opt-in local browser reminder notifications (deduplicated per calendar day in localStorage)
  useEffect(() => {
    if (!browserPrefs.enabled || notificationPermission !== 'granted') return;
    if (typeof Notification === 'undefined') return;

    const todayIso = getTodayIsoDate();
    const eligible = reminders.filter((item) => item.daysDiff <= browserPrefs.leadDays);
    if (eligible.length === 0) return;

    const notifiedToday = loadNotifiedIdsForDate(todayIso);
    const fresh = eligible.filter((item) => !notifiedToday.has(item.id));
    if (fresh.length === 0) return;

    for (const item of fresh) {
      notifiedToday.add(item.id);
    }
    saveNotifiedIdsForDate(todayIso, notifiedToday);

    try {
      const copy = COPY[lang];
      const topLines = fresh.slice(0, 3).map((item) => {
        const name = lang === 'th' ? item.titleTH : item.titleEN;
        const mLabel = lang === 'th' ? item.monthLabelTH : item.monthLabelEN;
        const tag =
          item.daysDiff < 0
            ? copy.overdueBy(Math.abs(item.daysDiff))
            : item.daysDiff === 0
            ? copy.dueToday
            : copy.dueInDays(item.daysDiff);
        return `• ${name} (${mLabel}): ${formatBaht(item.amount)} — ${tag}`;
      });
      if (fresh.length > 3) {
        topLines.push(
          lang === 'th'
            ? `และอีก ${fresh.length - 3} รายการ`
            : `+${fresh.length - 3} more`
        );
      }
      new Notification(`${copy.appTitle} — ${copy.remindersTitle}`, {
        body: topLines.join('\n'),
        tag: `bp-rs-due-${todayIso}`,
      });
    } catch {
      // Ignore browser/iframe notification errors safely
    }
  }, [browserPrefs, notificationPermission, reminders, lang]);

  // Helper to update React state & localStorage optimistically, then sync minimal field deltas to Firebase
  const commitMonthUpdate = useCallback(
    (
      updatedMonth: MonthRecord,
      writeMode: 'immediate' | 'debounced' = 'immediate',
      patches?: MonthFieldPatch[]
    ) => {
      registerOptimisticMonth(updatedMonth);
      setMonths((prev) => {
        const next = sortMonthsAsc(
          prev.map((m) => (m.monthId === updatedMonth.monthId ? updatedMonth : m))
        );
        scheduleSaveLocalMonths(next);
        return next;
      });
      if (patches && patches.length > 0) {
        if (writeMode === 'debounced') {
          patchMonthFieldsDebounced(updatedMonth.monthId, patches, updatedMonth, 250);
        } else {
          void patchMonthFieldsInFirebase(updatedMonth.monthId, patches, updatedMonth);
        }
      } else if (writeMode === 'debounced') {
        saveMonthToFirebaseDebounced(updatedMonth, 250);
      } else {
        void saveMonthToFirebase(updatedMonth);
      }
    },
    []
  );

  // Handlers
  const handleToggleLang = (nextLang: Language) => {
    setLang(nextLang);
    saveLanguage(nextLang);
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    if (syncState.source === 'none') {
      setAuthError({ code: 'auth/unavailable', message: t.googleAuthUnavailable });
      notify(t.googleAuthUnavailable);
      return;
    }
    setAuthBusy(true);
    const { user, errorCode, errorMessage } = await signInWithGooglePopup();
    setAuthBusy(false);

    if (errorCode) {
      if (
        errorCode === 'auth/popup-closed-by-user' ||
        errorCode === 'auth/cancelled-popup-request'
      ) {
        return;
      }
      setAuthError({ code: errorCode, message: errorMessage || errorCode });
      if (
        errorCode === 'auth/popup-blocked' ||
        errorCode === 'auth/operation-not-supported-in-this-environment'
      ) {
        notify(t.googleAuthPopupBlocked);
      } else if (errorCode === 'auth/unavailable') {
        notify(t.googleAuthUnavailable);
      } else {
        notify(t.googleAuthError(errorCode));
      }
      return;
    }

    if (user) {
      setAuthUser(user);
      setAuthError(null);
      if (syncState.mode === 'error') {
        setFirebaseTrigger((n) => n + 1);
      }
      const email = user.email.toLowerCase();
      if (adminEmails.length > 0) {
        if (adminEmails.includes(email)) {
          notify(t.googleAuthWelcomeAdmin(user.displayName));
        } else {
          notify(t.googleAuthNotAdmin);
        }
      }
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutFromGoogle();
    setAuthUser(null);
    setAuthError(null);
    notify(t.googleAuthSignedOut);
  };

  const handleSaveAdminEmails = (nextEmails: string[]) => {
    if (!isAdmin) return;
    setAdminEmails(nextEmails);
    void saveAdminEmailsToFirebase(nextEmails);
    notify(t.adminEmailsSavedToast);
  };

  const handleToggleMemberPaid = (memberId: string, billKey: BillKey) => {
    if (!isAdmin || !activeMonth) return;
    const member = activeMonth.members[memberId];
    if (!member) return;

    const nextPaid = !member.paid[billKey];
    const updated: MonthRecord = {
      ...activeMonth,
      members: {
        ...activeMonth.members,
        [memberId]: {
          ...member,
          paid: {
            ...member.paid,
            [billKey]: nextPaid,
          },
        },
      },
    };
    commitMonthUpdate(updated, 'immediate', [
      { path: ['members', memberId, 'paid', billKey], value: nextPaid },
    ]);
  };

  const handleUpdateMemberAmount = (
    memberId: string,
    field: BillKey | 'offering',
    value: number
  ) => {
    if (!isAdmin || !activeMonth) return;
    const member = activeMonth.members[memberId];
    if (!member) return;

    const updated: MonthRecord = {
      ...activeMonth,
      members: {
        ...activeMonth.members,
        [memberId]: {
          ...member,
          [field]: value,
        },
      },
    };
    commitMonthUpdate(updated, 'debounced', [
      { path: ['members', memberId, field], value },
    ]);
  };

  const handleMarkAllMemberPaid = (memberId: string, markPaid: boolean) => {
    if (!isAdmin || !activeMonth) return;
    const member = activeMonth.members[memberId];
    if (!member) return;

    const nextPaidFlags = {
      rent: member.rent > 0 ? markPaid : false,
      water: member.water > 0 ? markPaid : false,
      electricity: member.electricity > 0 ? markPaid : false,
      internet: member.internet > 0 ? markPaid : false,
    };

    const updated: MonthRecord = {
      ...activeMonth,
      members: {
        ...activeMonth.members,
        [memberId]: {
          ...member,
          paid: nextPaidFlags,
        },
      },
    };
    commitMonthUpdate(updated, 'immediate', [
      { path: ['members', memberId, 'paid'], value: nextPaidFlags },
    ]);
  };

  const handleToggleOutgoingPaid = (billKey: BillKey) => {
    if (!isAdmin || !activeMonth) return;
    const nextPaid = !activeMonth.outgoingPaid[billKey];
    const updated: MonthRecord = {
      ...activeMonth,
      outgoingPaid: {
        ...activeMonth.outgoingPaid,
        [billKey]: nextPaid,
      },
    };
    commitMonthUpdate(updated, 'immediate', [
      { path: ['outgoingPaid', billKey], value: nextPaid },
    ]);
  };

  const handleUpdateOutgoingAmount = (billKey: BillKey, amount: number) => {
    if (!isAdmin || !activeMonth) return;
    if (billKey === 'rent') {
      commitMonthUpdate(
        {
          ...activeMonth,
          outgoingActual: {
            ...activeMonth.outgoingActual,
            rent: amount,
          },
        },
        'debounced',
        [{ path: ['outgoingActual', 'rent'], value: amount }]
      );
      return;
    }

    // Auto-split utilities using Math.ceil(actual / splittingCount)
    const utilityKey = billKey as UtilityBillKey;
    const updated = applyAutoSplitUtility(activeMonth, utilityKey, amount, roommates);
    const patches: MonthFieldPatch[] = [
      { path: ['outgoingActual', utilityKey], value: amount },
    ];
    for (const [mId, rec] of Object.entries(updated.members)) {
      if (activeMonth.members[mId]?.[utilityKey] !== rec[utilityKey]) {
        patches.push({ path: ['members', mId, utilityKey], value: rec[utilityKey] });
      }
    }
    commitMonthUpdate(updated, 'debounced', patches);
  };

  const handleUpdateOutgoingDueDate = (billKey: BillKey, dueDate: string) => {
    if (!isAdmin || !activeMonth) return;
    const updated: MonthRecord = {
      ...activeMonth,
      outgoingDueDates: {
        ...activeMonth.outgoingDueDates,
        [billKey]: dueDate,
      },
    };
    commitMonthUpdate(updated, 'immediate', [
      { path: ['outgoingDueDates', billKey], value: dueDate },
    ]);
  };

  const handleUpdateMemberDueDate = (memberId: string, dueDate: string) => {
    if (!isAdmin || !activeMonth) return;
    const member = activeMonth.members[memberId];
    if (!member) return;
    const updated: MonthRecord = {
      ...activeMonth,
      members: {
        ...activeMonth.members,
        [memberId]: {
          ...member,
          dueDate,
        },
      },
    };
    commitMonthUpdate(updated, 'immediate', [
      { path: ['members', memberId, 'dueDate'], value: dueDate },
    ]);
  };

  const handleSaveDueDateDefaults = (nextDefaults: DueDateDefaults) => {
    if (!isAdmin) return;
    const clean = normalizeDueDateDefaults(nextDefaults);
    setDueDateDefaults(clean);
    void saveDueDateDefaultsToFirebase(clean);
    notify(t.dueDefaultsSavedToast);
  };

  const handleApplyDueDefaultsCurrentMonth = (nextDefaults: DueDateDefaults) => {
    if (!isAdmin || !activeMonth) return;
    const clean = normalizeDueDateDefaults(nextDefaults);
    setDueDateDefaults(clean);
    void saveDueDateDefaultsToFirebase(clean);

    const updated = applyDueDateDefaultsToMonth(activeMonth, clean, {
      overwriteExisting: true,
    });
    const patches: MonthFieldPatch[] = [];
    if (updated.outgoingDueDates) {
      patches.push({ path: ['outgoingDueDates'], value: updated.outgoingDueDates });
    }
    for (const [mId, rec] of Object.entries(updated.members)) {
      if (rec.dueDate !== undefined) {
        patches.push({ path: ['members', mId, 'dueDate'], value: rec.dueDate });
      }
    }
    commitMonthUpdate(updated, 'immediate', patches);
    notify(t.dueDefaultsAppliedCurrentToast(getMonthLabel(activeMonth, lang)));
  };

  const handleApplyDueDefaultsAllMonths = (nextDefaults: DueDateDefaults) => {
    if (!isAdmin) return;
    const clean = normalizeDueDateDefaults(nextDefaults);
    setDueDateDefaults(clean);
    void saveDueDateDefaultsToFirebase(clean);

    const updatedAll = sortMonthsAsc(
      months.map((m) =>
        applyDueDateDefaultsToMonth(m, clean, { overwriteExisting: true })
      )
    );
    setMonths(updatedAll);
    saveLocalMonths(updatedAll);
    void pushAllMonthsToFirebase(updatedAll);
    notify(t.dueDefaultsAppliedAllToast);
  };

  const handleSetAllOutgoingFifthNextMonth = (alsoUpdateDefaults = false) => {
    if (!isAdmin || !activeMonth) return;

    if (alsoUpdateDefaults) {
      const nextDefaults = normalizeDueDateDefaults({
        ...dueDateDefaults,
        outgoingDays: {
          rent: 5,
          water: 5,
          electricity: 5,
          internet: 5,
        },
      });
      setDueDateDefaults(nextDefaults);
      void saveDueDateDefaultsToFirebase(nextDefaults);
    }

    const targetIso = buildDateForNextMonth(activeMonth.monthId, 5);
    const nextOutgoingDueDates = buildOutgoingFifthNextMonthDueDates(activeMonth.monthId);
    const updated: MonthRecord = {
      ...activeMonth,
      outgoingDueDates: nextOutgoingDueDates,
    };
    commitMonthUpdate(updated, 'immediate', [
      { path: ['outgoingDueDates'], value: nextOutgoingDueDates },
    ]);
    notify(
      t.setAllOutgoingFifthToast(
        getMonthLabel(activeMonth, lang),
        formatShortDueDate(targetIso, lang, true)
      )
    );
  };

  const handleToggleBrowserReminders = async () => {
    const perm = getNotificationPermissionSafe();
    setNotificationPermission(perm);

    if (perm === 'unsupported') {
      notify(t.browserRemindersUnsupported);
      return;
    }

    if (browserPrefs.enabled && perm === 'granted') {
      const next: BrowserReminderPrefs = { ...browserPrefs, enabled: false };
      setBrowserPrefs(next);
      saveBrowserReminderPrefs(next);
      return;
    }

    if (perm === 'denied') {
      notify(t.browserRemindersDenied);
      return;
    }

    if (perm === 'default') {
      try {
        const requested = await Notification.requestPermission();
        setNotificationPermission(requested);
        if (requested !== 'granted') {
          notify(t.browserRemindersDenied);
          return;
        }
      } catch {
        notify(t.browserRemindersDenied);
        return;
      }
    }

    const next: BrowserReminderPrefs = { ...browserPrefs, enabled: true };
    setBrowserPrefs(next);
    saveBrowserReminderPrefs(next);
    notify(t.browserRemindersEnabled);
  };

  const handleChangeLeadDays = (leadDays: 1 | 2 | 3) => {
    const next: BrowserReminderPrefs = { ...browserPrefs, leadDays };
    setBrowserPrefs(next);
    saveBrowserReminderPrefs(next);
  };

  const handleQuickMarkReminderPaid = (item: ReminderItem) => {
    if (!isAdmin) return;
    const targetMonth = months.find((m) => m.monthId === item.monthId);
    if (!targetMonth) return;

    const title = lang === 'th' ? item.titleTH : item.titleEN;
    const mLabel = lang === 'th' ? item.monthLabelTH : item.monthLabelEN;

    if (item.kind === 'outgoing' && item.billKey) {
      const updated: MonthRecord = {
        ...targetMonth,
        outgoingPaid: {
          ...targetMonth.outgoingPaid,
          [item.billKey]: true,
        },
      };
      commitMonthUpdate(updated, 'immediate', [
        { path: ['outgoingPaid', item.billKey], value: true },
      ]);
      notify(t.quickMarkedPaidToast(title, mLabel));
      return;
    }

    if (item.kind === 'roommate' && item.memberId) {
      const member = targetMonth.members[item.memberId];
      if (!member) return;
      const nextPaidFlags = {
        rent: member.rent > 0 ? true : false,
        water: member.water > 0 ? true : false,
        electricity: member.electricity > 0 ? true : false,
        internet: member.internet > 0 ? true : false,
      };
      const updated: MonthRecord = {
        ...targetMonth,
        members: {
          ...targetMonth.members,
          [item.memberId]: {
            ...member,
            paid: nextPaidFlags,
          },
        },
      };
      commitMonthUpdate(updated, 'immediate', [
        { path: ['members', item.memberId, 'paid'], value: nextPaidFlags },
      ]);
      notify(t.quickMarkedPaidToast(title, mLabel));
    }
  };

  const handleDownloadMonthIcs = () => {
    if (!activeMonth) return;
    const monthLabel = getMonthLabel(activeMonth, lang);
    const dueDateIso = resolveMonthReminderDate(activeMonth);
    const dueFormatted = formatShortDueDate(dueDateIso, lang, true);
    const summary = calcMonthSummary(activeMonth);

    const lines: string[] = [];
    if (lang === 'th') {
      lines.push(`${t.appTitle} — สรุปบิลเดือน${monthLabel}`);
      lines.push(`วันครบกำหนดอ้างอิง: ${dueFormatted}`);
      lines.push('');
      lines.push(`รายจ่ายจริง (${formatBaht(summary.outgoingTotal)}):`);
      for (const billKey of BILL_KEYS) {
        const amt = activeMonth.outgoingActual[billKey] || 0;
        if (amt <= 0) continue;
        const paidMark = activeMonth.outgoingPaid[billKey] ? 'จ่ายแล้ว' : 'ยังไม่จ่าย';
        const due = activeMonth.outgoingDueDates?.[billKey];
        const duePart = due ? ` · ครบกำหนด ${formatShortDueDate(due, 'th')}` : '';
        lines.push(`- ${t.bills[billKey]}: ${formatBaht(amt)} (${paidMark}${duePart})`);
      }
      lines.push('');
      lines.push('ยอดสมาชิก (รายรับ):');
      for (const memberId of orderedMemberIds) {
        const rec = activeMonth.members[memberId];
        if (!rec) continue;
        const ms = calcMemberSummary(rec);
        const name = getMemberDisplayName(memberId, 'th', roommates);
        const statusText =
          ms.status === 'paid'
            ? 'จ่ายแล้ว'
            : ms.status === 'partial'
            ? `ค้าง ${formatBaht(ms.pending)}`
            : 'ยังไม่จ่าย';
        const duePart = rec.dueDate
          ? ` · ครบกำหนด ${formatShortDueDate(rec.dueDate, 'th')}`
          : '';
        lines.push(`- ${name}: ${formatBaht(ms.netTotal)} (${statusText}${duePart})`);
      }
    } else {
      lines.push(`${t.appTitle} — ${monthLabel} Summary`);
      lines.push(`Target Due Date: ${dueFormatted}`);
      lines.push('');
      lines.push(`Outgoing Bills (${formatBaht(summary.outgoingTotal)}):`);
      for (const billKey of BILL_KEYS) {
        const amt = activeMonth.outgoingActual[billKey] || 0;
        if (amt <= 0) continue;
        const paidMark = activeMonth.outgoingPaid[billKey] ? 'Paid' : 'Unpaid';
        const due = activeMonth.outgoingDueDates?.[billKey];
        const duePart = due ? ` · Due ${formatShortDueDate(due, 'en')}` : '';
        lines.push(`- ${t.bills[billKey]}: ${formatBaht(amt)} (${paidMark}${duePart})`);
      }
      lines.push('');
      lines.push('Roommate Collections:');
      for (const memberId of orderedMemberIds) {
        const rec = activeMonth.members[memberId];
        if (!rec) continue;
        const ms = calcMemberSummary(rec);
        const name = getMemberDisplayName(memberId, 'en', roommates);
        const statusText =
          ms.status === 'paid'
            ? 'Paid'
            : ms.status === 'partial'
            ? `Remaining ${formatBaht(ms.pending)}`
            : 'Unpaid';
        const duePart = rec.dueDate
          ? ` · Due ${formatShortDueDate(rec.dueDate, 'en')}`
          : '';
        lines.push(`- ${name}: ${formatBaht(ms.netTotal)} (${statusText}${duePart})`);
      }
    }

    const ok = downloadIcsReminder({
      uidKey: `month-${activeMonth.monthId}`,
      summary:
        lang === 'th'
          ? `เตือนค่าห้องและบิลประจำเดือน ${monthLabel} (${formatBaht(summary.outgoingTotal)})`
          : `${t.appTitle} ${monthLabel} Rent & Bills (${formatBaht(summary.outgoingTotal)})`,
      description: lines.join('\n'),
      dueDateIso,
      filenameSlug: `billstrack-${activeMonth.monthId}`,
    });
    if (ok) {
      notify(t.monthCalendarAddedToast(monthLabel, dueFormatted));
    }
  };

  const handleAutoSplitAllUtilities = () => {
    if (!isAdmin || !activeMonth) return;
    const updated = recalculateAllUtilitiesForMonth(activeMonth, roommates);
    commitMonthUpdate(updated, 'immediate', [
      { path: ['members'], value: updated.members },
    ]);
    notify(t.autoSplitAll);
  };

  const handleToggleRoommateInCurrentMonth = (
    profile: RoommateProfile,
    activate: boolean,
    customRoster?: RoommateProfile[]
  ) => {
    if (!isAdmin || !activeMonth) return;
    const activeRoster = customRoster ?? roommates;
    const displayName = lang === 'th' ? profile.labelTH : profile.labelEN;

    if (activate) {
      if (activeMonth.members[profile.id]) return;
      const withMember: MonthRecord = {
        ...activeMonth,
        members: {
          ...activeMonth.members,
          [profile.id]: {
            rent: profile.defaultRent,
            water: 0,
            electricity: 0,
            internet: 0,
            offering: 0,
            paid: { rent: false, water: false, electricity: false, internet: false },
            dueDate: buildDateForMonth(
              activeMonth.monthId,
              dueDateDefaults.roommateDay
            ),
          },
        },
      };
      const recalculated = recalculateAllUtilitiesForMonth(withMember, activeRoster);
      commitMonthUpdate(recalculated);
      notify(t.roommateToggledOnToast(displayName));
    } else {
      const removed = activeMonth.members[profile.id];
      if (!removed) return;
      if (Object.keys(activeMonth.members).length <= 1) return;

      const nextMembers = { ...activeMonth.members };
      delete nextMembers[profile.id];

      const withoutMember: MonthRecord = {
        ...activeMonth,
        members: nextMembers,
      };
      const recalculated = recalculateAllUtilitiesForMonth(withoutMember, activeRoster);
      commitMonthUpdate(recalculated);
      notify(t.roommateToggledOffToast(displayName));
    }
  };

  const handleAddRoommate = (
    profile: RoommateProfile,
    activateInCurrentMonth: boolean
  ) => {
    if (!isAdmin) return;
    const nextRoster = [...roommates, profile];
    setRoommates(nextRoster);
    void saveRoommatesToFirebase(nextRoster);

    if (activateInCurrentMonth && activeMonth) {
      handleToggleRoommateInCurrentMonth(profile, true, nextRoster);
    } else {
      notify(t.roommateAddedToast(lang === 'th' ? profile.labelTH : profile.labelEN));
    }
  };

  const handleUpdateRoommate = (
    updatedProfile: RoommateProfile,
    syncRentToCurrentMonth: boolean
  ) => {
    if (!isAdmin) return;
    const prevProfile = roommates.find((r) => r.id === updatedProfile.id);
    const nextRoster = roommates.map((r) =>
      r.id === updatedProfile.id ? updatedProfile : r
    );
    setRoommates(nextRoster);
    void saveRoommatesToFirebase(nextRoster);

    if (activeMonth && activeMonth.members[updatedProfile.id]) {
      let nextMonth = activeMonth;
      const existingRecord = activeMonth.members[updatedProfile.id];

      if (syncRentToCurrentMonth) {
        nextMonth = {
          ...nextMonth,
          members: {
            ...nextMonth.members,
            [updatedProfile.id]: {
              ...existingRecord,
              rent: updatedProfile.defaultRent,
            },
          },
        };
      }

      if (prevProfile && prevProfile.splitsUtilities !== updatedProfile.splitsUtilities) {
        nextMonth = recalculateAllUtilitiesForMonth(nextMonth, nextRoster);
      }

      if (nextMonth !== activeMonth) {
        commitMonthUpdate(nextMonth);
      }
    }

    notify(
      t.roommateUpdatedToast(
        lang === 'th' ? updatedProfile.labelTH : updatedProfile.labelEN
      )
    );
  };

  const handleRemoveRoommateFromRoster = (roommateId: string) => {
    if (!isAdmin || roommates.length <= 1) return;
    const target = roommates.find((r) => r.id === roommateId);
    const nextRoster = roommates.filter((r) => r.id !== roommateId);
    setRoommates(nextRoster);
    void saveRoommatesToFirebase(nextRoster);
    notify(
      t.roommateRemovedToast(
        target ? (lang === 'th' ? target.labelTH : target.labelEN) : roommateId
      )
    );
  };

  const handleRemoveMemberFromCurrentMonth = (memberId: string) => {
    if (!isAdmin || !activeMonth) return;
    const profile = roommates.find((r) => r.id === memberId) ?? {
      id: memberId,
      labelTH: memberId,
      labelEN: memberId,
      defaultRent: activeMonth.members[memberId]?.rent ?? 0,
      splitsUtilities: true,
    };
    handleToggleRoommateInCurrentMonth(profile, false);
  };

  const handleCreateNewMonth = (newMonth: MonthRecord) => {
    const next = sortMonthsAsc([...months, newMonth]);
    setMonths(next);
    saveLocalMonths(next);
    setSelectedMonthId(newMonth.monthId);
    setNewMonthModalOpen(false);
    void saveMonthToFirebase(newMonth);
    notify(t.monthCreatedToast(getMonthLabel(newMonth, lang)));
  };

  const handleDeleteCurrentMonth = () => {
    if (
      !isAdmin ||
      !activeMonth ||
      months.length <= 1 ||
      isCoreMonthId(activeMonth.monthId)
    ) {
      return;
    }
    const targetId = activeMonth.monthId;
    const targetLabel = getMonthLabel(activeMonth, lang);
    const next = months.filter((m) => m.monthId !== targetId);
    setMonths(next);
    saveLocalMonths(next);
    setSelectedMonthId(next[next.length - 1]?.monthId ?? '');
    void deleteMonthFromFirebase(targetId);
    notify(t.monthDeletedToast(targetLabel));
  };

  const handleSaveFirebaseConfig = async (config: FirebaseConfigValues) => {
    if (!isAdmin) return;
    saveFirebaseConfig(config);
    await resetFirebaseClient();
    setAuthError(null);
    setFirebaseTrigger((n) => n + 1);
    notify(t.firebaseSavedToast);
  };

  const handleDisconnectFirebase = async () => {
    if (!isAdmin) return;
    saveFirebaseConfig(null);
    await resetFirebaseClient();
    setAuthUser(null);
    setAuthError(null);
    setFirebaseTrigger((n) => n + 1);
    notify(t.firebaseDisconnectedToast);
  };

  const handleSyncNow = async () => {
    if (!isAdmin) return;
    if (syncState.mode === 'error') {
      setFirebaseTrigger((n) => n + 1);
      return;
    }
    const ok = await syncPendingWithCloud();
    if (ok) {
      notify(t.syncedNowToast);
    }
  };

  const orderedMemberIds = activeMonth
    ? getOrderedMemberIds(activeMonth.members, roommates)
    : [];

  const unpaidRoommateCount = useMemo(() => {
    if (!activeMonth) return 0;
    return orderedMemberIds.filter((id) => {
      const rec = activeMonth.members[id];
      if (!rec) return false;
      const ms = calcMemberSummary(rec);
      return ms.status !== 'paid' && ms.pending > 0;
    }).length;
  }, [activeMonth, orderedMemberIds]);

  return (
    <div className="min-h-screen bg-[#0B0E14] text-zinc-100 flex flex-col">
      {/* Top Header */}
      <Header
        lang={lang}
        onToggleLang={handleToggleLang}
        isAdmin={isAdmin}
        authUser={authUser}
        authBusy={authBusy}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleSignOut={handleGoogleSignOut}
        onOpenSettings={(initialTab = 'firebase') =>
          setSettingsModal({
            open: true,
            initialTab: isAdmin ? initialTab : 'admin',
          })
        }
        syncState={syncState}
        roommates={roommates}
        reminders={reminders}
        urgentReminderCount={urgentReminderCount}
        hasOverdueReminders={overdueReminders.length > 0}
        notificationsOpen={notificationsOpen}
        onToggleNotifications={() => setNotificationsOpen((prev) => !prev)}
        onCloseNotifications={() => setNotificationsOpen(false)}
        browserPrefs={browserPrefs}
        notificationPermission={notificationPermission}
        onToggleBrowserReminders={() => void handleToggleBrowserReminders()}
        onChangeLeadDays={handleChangeLeadDays}
        onSelectMonth={setSelectedMonthId}
        onQuickMarkPaid={handleQuickMarkReminderPaid}
      />

      {/* Horizontal Scrollable Month Tabs */}
      <MonthTabs
        months={months}
        selectedMonthId={activeMonth?.monthId ?? ''}
        onSelectMonth={setSelectedMonthId}
        lang={lang}
        isAdmin={isAdmin}
        onOpenNewMonth={() => setNewMonthModalOpen(true)}
      />

      {/* Mobile & Tablet Segmented Sub-View Switcher (< lg) */}
      {activeMonth && monthSummary && (
        <div className="lg:hidden border-b border-white/[0.06] bg-[#0B0E14]">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2">
            <div
              role="tablist"
              aria-label="Dashboard sections"
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#131822] border border-white/[0.08]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === 'overview'}
                onClick={() => setMobileTab('overview')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-w-0 cursor-pointer ${
                  mobileTab === 'overview'
                    ? 'bg-zinc-100 text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.tabOverview}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === 'roommates'}
                onClick={() => setMobileTab('roommates')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-w-0 cursor-pointer ${
                  mobileTab === 'roommates'
                    ? 'bg-zinc-100 text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.tabRoommates}</span>
                {unpaidRoommateCount > 0 && (
                  <span
                    className={`font-mono-num tabular-nums text-[10px] px-1.5 py-0.5 rounded-md leading-none shrink-0 ${
                      mobileTab === 'roommates'
                        ? 'bg-zinc-950/15 text-zinc-900'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {unpaidRoommateCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === 'bills'}
                onClick={() => setMobileTab('bills')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-w-0 cursor-pointer ${
                  mobileTab === 'bills'
                    ? 'bg-zinc-100 text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Receipt className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.tabBills}</span>
                <span
                  className={`font-mono-num tabular-nums text-[10px] px-1.5 py-0.5 rounded-md leading-none shrink-0 ${
                    mobileTab === 'bills'
                      ? 'bg-zinc-950/15 text-zinc-900'
                      : 'bg-white/[0.06] text-zinc-400'
                  }`}
                >
                  {monthSummary.outgoingPaidCount}/4
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-5 lg:py-6 space-y-4 sm:space-y-5 lg:space-y-6 pb-16">
        {/* Dismissible Due Soon / Overdue Top Alert Banner (Overview on < lg, always on lg:) */}
        {!bannerDismissed && urgentReminderCount > 0 && (
          <div className={mobileTab === 'overview' ? 'block' : 'hidden lg:block'}>
            <DueAlertBanner
              lang={lang}
              overdueCount={overdueReminders.length}
              dueSoonCount={dueSoonReminders.length}
              mostUrgentItem={overdueReminders[0] ?? dueSoonReminders[0] ?? null}
              onViewReminders={() => setNotificationsOpen(true)}
              onJumpToUrgentMonth={(monthId) => setSelectedMonthId(monthId)}
              onDismiss={() => setBannerDismissed(true)}
            />
          </div>
        )}

        {/* Actionable Firebase Google Sign-In Error Banner */}
        {authError && (
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-rose-200">
                      {t.authHelpTitle}
                    </span>
                    <span className="text-xs font-mono text-rose-300/90">
                      ({authError.code})
                    </span>
                  </div>
                  <p className="text-xs text-rose-200/85 leading-relaxed">
                    {authError.code === 'auth/unauthorized-domain'
                      ? t.authUnauthorizedDomainHelp(window.location.hostname)
                      : authError.code === 'auth/operation-not-allowed' ||
                        authError.code === 'auth/configuration-not-found'
                      ? t.authProviderDisabledHelp
                      : authError.code === 'auth/popup-blocked' ||
                        authError.code === 'auth/operation-not-supported-in-this-environment'
                      ? t.authPopupBlockedHelp
                      : authError.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                aria-label={t.close}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-300/80 hover:text-rose-100 hover:bg-rose-500/15 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pl-6">
              {authError.code === 'auth/unauthorized-domain' && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(window.location.hostname);
                      notify(`${t.domainCopied}: ${window.location.hostname}`);
                    } catch {
                      notify(window.location.hostname);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-rose-500/20 border border-rose-400/40 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>
                    {t.copyDomain}: {window.location.hostname}
                  </span>
                </button>
              )}

              {isAdmin &&
                (authError.code === 'auth/unauthorized-domain' ||
                  authError.code === 'auth/operation-not-allowed' ||
                  authError.code === 'auth/configuration-not-found') &&
                getActiveProjectId() && (
                  <a
                    href={
                      authError.code === 'auth/unauthorized-domain'
                        ? `https://console.firebase.google.com/project/${encodeURIComponent(getActiveProjectId() || '')}/authentication/settings`
                        : `https://console.firebase.google.com/project/${encodeURIComponent(getActiveProjectId() || '')}/authentication/providers`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#131822] border border-white/[0.12] text-xs font-medium text-zinc-100 hover:bg-[#19202D] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{t.openFirebaseConsole}</span>
                  </a>
                )}

              {(authError.code === 'auth/popup-blocked' ||
                authError.code === 'auth/operation-not-supported-in-this-environment' ||
                authError.code === 'auth/internal-error') && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#131822] border border-white/[0.12] text-xs font-medium text-zinc-100 hover:bg-[#19202D] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t.openInNewTab}</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* Quiet View-Only Hint */}
        {!isAdmin && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#131822]/80 border border-white/[0.06] text-xs text-zinc-400">
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="w-3.5 h-3.5 shrink-0 text-zinc-500" />
              <span className="truncate">
                {authUser
                  ? `${t.viewOnlyNotAdmin} · ${authUser.email}`
                  : t.viewOnlyBanner}
              </span>
            </div>
            {authUser ? (
              <button
                type="button"
                onClick={() => void handleGoogleSignOut()}
                className="text-zinc-300 hover:text-zinc-100 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.signOut}
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleSignIn()}
                className="text-emerald-400 hover:text-emerald-300 font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {t.signInGoogle}
              </button>
            )}
          </div>
        )}

        {/* KPI Summary Cards + Mobile Overview Quick Summary */}
        {monthSummary && (
          <div
            className={
              mobileTab === 'overview'
                ? 'space-y-4'
                : 'hidden lg:block space-y-4'
            }
          >
            <KpiSummary
              summary={monthSummary}
              cumulativeSurplus={cumulativeSurplus}
              lang={lang}
            />

            {activeMonth && (
              <MobileOverviewSummary
                month={activeMonth}
                orderedMemberIds={orderedMemberIds}
                roommates={roommates}
                lang={lang}
                onJumpToRoommates={() => setMobileTab('roommates')}
                onJumpToBills={() => setMobileTab('bills')}
                onDownloadMonthIcs={handleDownloadMonthIcs}
              />
            )}
          </div>
        )}

        {/* Primary Ledger Workspace: Roommate Collections + Outgoing Bills */}
        {activeMonth && (
          <div
            className={`grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start ${
              mobileTab === 'overview' ? 'hidden lg:grid' : ''
            }`}
          >
            {/* Left / Main: Roommate Collection Cards */}
            <section
              aria-label={t.sectionCollections}
              className={`lg:col-span-8 space-y-3 min-w-0 ${
                mobileTab === 'roommates' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex items-baseline gap-2 min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-semibold text-zinc-100 truncate">
                    {t.sectionCollections}
                  </h2>
                  <span className="text-xs text-zinc-500 whitespace-nowrap shrink-0">
                    · {getMonthLabel(activeMonth, lang)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => setCompactRoommateItems((prev) => !prev)}
                    aria-pressed={compactRoommateItems}
                    className={`inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      compactRoommateItems
                        ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20'
                        : 'bg-[#131822] border-white/[0.09] text-zinc-300 hover:text-zinc-100 hover:border-white/[0.18]'
                    }`}
                  >
                    {compactRoommateItems ? (
                      <>
                        <ChevronsUpDown className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.expandItemsBtn}</span>
                      </>
                    ) : (
                      <>
                        <ChevronsDownUp className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.compactItemsBtn}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMonthIcs}
                    className="inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg bg-[#131822] border border-white/[0.09] text-xs font-medium text-zinc-200 hover:text-zinc-50 hover:border-white/[0.18] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>{t.addMonthCalendarReminder}</span>
                  </button>

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={handleAutoSplitAllUtilities}
                        className="inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg bg-[#131822] border border-white/[0.09] text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:border-white/[0.18] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Calculator className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{t.autoSplitAll}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRoommateManagerOpen(true)}
                        className="inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg bg-[#131822] border border-white/[0.09] text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:border-white/[0.18] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Users className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>{t.editRoommates}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                {orderedMemberIds.map((memberId) => (
                  <RoommateCard
                    key={`${activeMonth.monthId}-${memberId}`}
                    month={activeMonth}
                    memberId={memberId}
                    member={activeMonth.members[memberId]}
                    roommates={roommates}
                    lang={lang}
                    isAdmin={isAdmin}
                    compactItems={compactRoommateItems}
                    canRemoveFromMonth={orderedMemberIds.length > 1}
                    onTogglePaid={handleToggleMemberPaid}
                    onUpdateAmount={handleUpdateMemberAmount}
                    onUpdateDueDate={handleUpdateMemberDueDate}
                    onMarkAllPaid={handleMarkAllMemberPaid}
                    onRemoveMember={handleRemoveMemberFromCurrentMonth}
                    onNotify={notify}
                  />
                ))}
              </div>
            </section>

            {/* Right / Secondary: Outgoing Bills Tracker */}
            <aside
              className={`lg:col-span-4 lg:sticky lg:top-20 min-w-0 ${
                mobileTab === 'bills' ? 'block' : 'hidden lg:block'
              }`}
            >
              <OutgoingBillsCard
                month={activeMonth}
                roommates={roommates}
                lang={lang}
                isAdmin={isAdmin}
                canDeleteMonth={months.length > 1 && !isCoreMonthId(activeMonth.monthId)}
                onToggleOutgoingPaid={handleToggleOutgoingPaid}
                onUpdateOutgoingAmount={handleUpdateOutgoingAmount}
                onUpdateOutgoingDueDate={handleUpdateOutgoingDueDate}
                onSetAllOutgoingFifthNextMonth={() =>
                  handleSetAllOutgoingFifthNextMonth(false)
                }
                onDeleteMonth={handleDeleteCurrentMonth}
              />
            </aside>
          </div>
        )}
      </main>

      {/* Modals */}
      <NewMonthModal
        isOpen={newMonthModalOpen}
        lang={lang}
        existingMonths={months}
        roommates={roommates}
        dueDateDefaults={dueDateDefaults}
        onCreate={handleCreateNewMonth}
        onClose={() => setNewMonthModalOpen(false)}
      />

      <RoommateManagerModal
        isOpen={roommateManagerOpen}
        lang={lang}
        roommates={roommates}
        activeMonth={activeMonth}
        onClose={() => setRoommateManagerOpen(false)}
        onAddRoommate={handleAddRoommate}
        onUpdateRoommate={handleUpdateRoommate}
        onRemoveRoommateFromRoster={handleRemoveRoommateFromRoster}
        onToggleRoommateInCurrentMonth={(profile, active) =>
          handleToggleRoommateInCurrentMonth(profile, active)
        }
      />

      <SettingsModal
        isOpen={settingsModal.open}
        initialTab={settingsModal.initialTab}
        lang={lang}
        isAdmin={isAdmin}
        adminEmails={adminEmails}
        authUser={authUser}
        roommatesCount={roommates.length}
        activeMonthMemberCount={orderedMemberIds.length}
        activeMonthLabel={activeMonth ? getMonthLabel(activeMonth, lang) : ''}
        dueDateDefaults={dueDateDefaults}
        browserPrefs={browserPrefs}
        notificationPermission={notificationPermission}
        syncState={syncState}
        months={months}
        onClose={() => setSettingsModal((prev) => ({ ...prev, open: false }))}
        onSaveFirebaseConfig={handleSaveFirebaseConfig}
        onDisconnectFirebase={handleDisconnectFirebase}
        onSyncNow={handleSyncNow}
        onSaveAdminEmails={handleSaveAdminEmails}
        onSaveDueDateDefaults={handleSaveDueDateDefaults}
        onApplyDueDefaultsCurrentMonth={handleApplyDueDefaultsCurrentMonth}
        onApplyDueDefaultsAllMonths={handleApplyDueDefaultsAllMonths}
        onSetAllOutgoingFifthNextMonth={() =>
          handleSetAllOutgoingFifthNextMonth(true)
        }
        onToggleBrowserReminders={() => void handleToggleBrowserReminders()}
        onChangeLeadDays={handleChangeLeadDays}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onOpenRoommateManager={() => setRoommateManagerOpen(true)}
        onNotify={notify}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-4 py-2.5 rounded-xl bg-zinc-100 text-zinc-950 text-xs sm:text-sm font-semibold shadow-xl border border-white/20 text-center"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

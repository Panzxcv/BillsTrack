import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import type {
  AuthUserProfile,
  BrowserReminderPrefs,
  Language,
  ReminderItem,
  RoommateProfile,
  SyncState,
} from '../types';
import { COPY } from '../utils/i18n';
import { NotificationPopover } from './NotificationPopover';

interface HeaderProps {
  lang: Language;
  onToggleLang: (lang: Language) => void;
  isAdmin: boolean;
  authUser: AuthUserProfile | null;
  authBusy: boolean;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onOpenSettings: (initialTab?: 'firebase' | 'admin') => void;
  syncState: SyncState;
  roommates: RoommateProfile[];
  reminders: ReminderItem[];
  urgentReminderCount: number;
  hasOverdueReminders: boolean;
  notificationsOpen: boolean;
  onToggleNotifications: () => void;
  onCloseNotifications: () => void;
  browserPrefs: BrowserReminderPrefs;
  notificationPermission: NotificationPermission | 'unsupported';
  onToggleBrowserReminders: () => void;
  onChangeLeadDays: (days: 1 | 2 | 3) => void;
  onSelectMonth: (monthId: string) => void;
  onQuickMarkPaid: (item: ReminderItem) => void;
}

function BillsTrackLogo() {
  return (
    <span
      className="inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#131822] border border-white/[0.1] shrink-0"
      aria-hidden="true"
    >
      <svg
        className="w-[18px] h-[18px] sm:w-5 sm:h-5"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M3.75 10.6L12 3.75L20.25 10.6V19.25C20.25 19.9404 19.6904 20.5 19 20.5H5C4.30964 20.5 3.75 19.9404 3.75 19.25V10.6Z"
          fill="#34D399"
          fillOpacity="0.08"
          stroke="#F4F4F5"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 14.3L11 16.8L15.9 11.6"
          stroke="#34D399"
          strokeWidth="2.15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function GoogleIcon() {
  return (
    <svg
      className="w-4 h-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.19 7.19 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1C6.23 6.87 8.88 4.76 12 4.76z"
      />
    </svg>
  );
}

export function Header({
  lang,
  onToggleLang,
  isAdmin,
  authUser,
  authBusy,
  onGoogleSignIn,
  onGoogleSignOut,
  onOpenSettings,
  syncState,
  roommates,
  reminders,
  urgentReminderCount,
  hasOverdueReminders,
  notificationsOpen,
  onToggleNotifications,
  onCloseNotifications,
  browserPrefs,
  notificationPermission,
  onToggleBrowserReminders,
  onChangeLeadDays,
  onSelectMonth,
  onQuickMarkPaid,
}: HeaderProps) {
  const t = COPY[lang];
  const [avatarFailed, setAvatarFailed] = useState(false);
  const bellButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [authUser?.photoURL]);

  const renderSyncPill = () => {
    let baseClasses =
      'inline-flex items-center justify-center gap-1.5 rounded-full p-1.5 sm:px-2.5 sm:py-1 text-xs font-medium whitespace-nowrap shrink-0';
    let interactiveClasses = '';
    let label = t.localMode;
    let adminTitle = t.firebaseStatusLocal;
    let content = (
      <>
        <CloudOff className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden md:inline">{t.localMode}</span>
      </>
    );

    if (syncState.mode === 'live') {
      if (syncState.isSyncing) {
        baseClasses += ' bg-sky-500/12 border border-sky-500/30 text-sky-300';
        interactiveClasses = 'hover:bg-sky-500/20 transition-colors cursor-pointer';
        label = t.syncing;
        adminTitle = t.syncing;
        content = (
          <>
            <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
            <span className="hidden md:inline">{t.syncing}</span>
          </>
        );
      } else if (syncState.fromCache) {
        baseClasses += ' bg-amber-500/12 border border-amber-500/30 text-amber-300';
        interactiveClasses = 'hover:bg-amber-500/20 transition-colors cursor-pointer';
        label = t.offlineCached;
        adminTitle = t.offlineCached;
        content = (
          <>
            <CloudOff className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">{t.offlineCached}</span>
          </>
        );
      } else {
        baseClasses +=
          ' bg-emerald-500/12 border border-emerald-500/30 text-emerald-300';
        interactiveClasses =
          'hover:bg-emerald-500/20 transition-colors cursor-pointer';
        label = t.firebaseLive;
        adminTitle = t.firebaseStatusLive;
        content = (
          <>
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">{t.firebaseLive}</span>
          </>
        );
      }
    } else if (syncState.mode === 'connecting') {
      baseClasses += ' bg-sky-500/12 border border-sky-500/30 text-sky-300';
      interactiveClasses = 'hover:bg-sky-500/20 transition-colors cursor-pointer';
      label = t.connecting;
      adminTitle = t.connecting;
      content = (
        <>
          <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
          <span className="hidden md:inline">{t.connecting}</span>
        </>
      );
    } else if (syncState.mode === 'error') {
      baseClasses += ' bg-rose-500/12 border border-rose-500/30 text-rose-300';
      interactiveClasses = 'hover:bg-rose-500/20 transition-colors cursor-pointer';
      label = t.syncError;
      adminTitle = syncState.errorMessage || t.syncError;
      content = (
        <>
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">{t.syncError}</span>
        </>
      );
    } else {
      baseClasses += ' bg-zinc-800/80 border border-white/[0.08] text-zinc-400';
      interactiveClasses =
        'hover:text-zinc-200 hover:border-white/[0.15] transition-colors cursor-pointer';
    }

    if (!isAdmin) {
      return (
        <span
          className={`${baseClasses} select-none`}
          title={label}
          aria-label={label}
        >
          {content}
        </span>
      );
    }

    return (
      <button
        type="button"
        onClick={() => onOpenSettings('firebase')}
        className={`${baseClasses} ${interactiveClasses}`}
        title={adminTitle}
        aria-label={label}
      >
        {content}
      </button>
    );
  };

  const userInitial = authUser
    ? (authUser.displayName || authUser.email || 'U').charAt(0).toUpperCase()
    : 'U';

  return (
    <header className="sticky top-0 z-40 bg-[#0B0E14]/92 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-13 sm:h-14 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Left: Brand Logo + Title + Sync Status Pill */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <BillsTrackLogo />
            <h1 className="font-display text-sm sm:text-lg font-bold tracking-tight text-zinc-50 truncate">
              {t.appTitle}
            </h1>
          </div>
          {renderSyncPill()}
        </div>

        {/* Right: TH|EN toggle + Google Auth + Bell + Settings */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Language Segmented Control */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#131822] border border-white/[0.08] shrink-0"
            role="group"
            aria-label="Language"
          >
            <button
              type="button"
              onClick={() => onToggleLang('th')}
              className={`px-1.5 sm:px-2.5 py-1 min-h-[30px] sm:min-h-[34px] text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'th'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              TH
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={`px-1.5 sm:px-2.5 py-1 min-h-[30px] sm:min-h-[34px] text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'en'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              EN
            </button>
          </div>

          {/* Google Sign-In / Signed-In User Control */}
          {authUser ? (
            <div className="inline-flex items-center gap-1 sm:gap-1.5 pl-1 pr-0.5 sm:pl-1.5 sm:pr-1 py-0.5 sm:py-1 min-h-[36px] sm:min-h-[40px] rounded-lg bg-[#131822] border border-white/[0.1] shrink-0 min-w-0">
              {/* Avatar */}
              {authUser.photoURL && !avatarFailed ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-6 h-6 rounded-full object-cover shrink-0 border border-white/15"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold flex items-center justify-center shrink-0">
                  {userInitial}
                </div>
              )}

              {/* Name (desktop) */}
              <span className="hidden lg:inline text-xs font-medium text-zinc-200 max-w-[110px] truncate">
                {authUser.displayName}
              </span>

              {/* Role Badge */}
              {isAdmin ? (
                <span
                  title={t.adminBadge}
                  className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span className="hidden sm:inline">{t.adminBadge}</span>
                </span>
              ) : (
                <span
                  title={t.viewOnlyNotAdmin}
                  className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/30 text-[10px] sm:text-[11px] font-medium text-amber-300 whitespace-nowrap shrink-0"
                >
                  {t.viewOnly}
                </span>
              )}

              {/* Sign Out Button */}
              <button
                type="button"
                onClick={onGoogleSignOut}
                title={t.signOut}
                aria-label={t.signOut}
                className="inline-flex items-center justify-center gap-1 h-7 sm:h-8 px-1.5 sm:px-2 rounded-md text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{t.signOut}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={onGoogleSignIn}
              title={t.signInGoogle}
              aria-label={t.signInGoogle}
              className="inline-flex items-center justify-center gap-1.5 min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 rounded-lg bg-[#131822] border border-white/[0.1] text-xs font-medium text-zinc-100 hover:bg-[#19202D] hover:border-white/[0.2] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authBusy ? (
                <Loader2 className="w-4 h-4 animate-spin text-zinc-300 shrink-0" />
              ) : (
                <GoogleIcon />
              )}
              <span className="hidden sm:inline">{t.signInGoogle}</span>
              <span className="sm:hidden">{t.signInGoogleShort}</span>
            </button>
          )}

          {/* Notification Bell + Popover */}
          <div className="relative shrink-0">
            <button
              ref={bellButtonRef}
              type="button"
              onClick={onToggleNotifications}
              title={t.remindersTitle}
              aria-label={t.remindersTitle}
              aria-expanded={notificationsOpen}
              className={`relative inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] rounded-lg border transition-colors shrink-0 cursor-pointer ${
                notificationsOpen
                  ? 'bg-[#19202D] border-white/[0.2] text-zinc-50'
                  : 'bg-[#131822] border-white/[0.08] text-zinc-300 hover:text-zinc-100 hover:border-white/[0.18]'
              }`}
            >
              <Bell className="w-4 h-4" />
              {urgentReminderCount > 0 && (
                <span
                  className={`absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold font-mono-num tabular-nums flex items-center justify-center leading-none border border-[#0B0E14] ${
                    hasOverdueReminders
                      ? 'bg-rose-500 text-white'
                      : 'bg-amber-400 text-zinc-950'
                  }`}
                >
                  {urgentReminderCount > 99 ? '99+' : urgentReminderCount}
                </span>
              )}
            </button>

            <NotificationPopover
              isOpen={notificationsOpen}
              onClose={onCloseNotifications}
              lang={lang}
              isAdmin={isAdmin}
              roommates={roommates}
              reminders={reminders}
              browserPrefs={browserPrefs}
              notificationPermission={notificationPermission}
              onToggleBrowserReminders={onToggleBrowserReminders}
              onChangeLeadDays={onChangeLeadDays}
              onSelectMonth={onSelectMonth}
              onQuickMarkPaid={onQuickMarkPaid}
              anchorRef={bellButtonRef}
            />
          </div>

          {/* Settings Gear Button */}
          <button
            type="button"
            onClick={() => onOpenSettings(isAdmin ? 'firebase' : 'admin')}
            title={t.settings}
            aria-label={t.settings}
            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] rounded-lg bg-[#131822] border border-white/[0.08] text-zinc-300 hover:text-zinc-100 hover:border-white/[0.18] transition-colors shrink-0 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

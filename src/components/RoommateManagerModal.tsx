import { useEffect, useState } from 'react';
import { Check, Pencil, Trash2, UserPlus, Users, X } from 'lucide-react';
import type { Language, MonthRecord, RoommateProfile } from '../types';
import {
  getColorTokenByHex,
  getDefaultColorForMemberId,
  getRoommateInitial,
  ROOMMATE_COLOR_SWATCHES,
} from '../utils/accentColors';
import { COPY, formatBaht, getMonthLabel } from '../utils/i18n';

interface RoommateManagerModalProps {
  isOpen: boolean;
  lang: Language;
  roommates: RoommateProfile[];
  activeMonth: MonthRecord | null;
  onClose: () => void;
  onAddRoommate: (profile: RoommateProfile, activateInCurrentMonth: boolean) => void;
  onUpdateRoommate: (
    updated: RoommateProfile,
    syncRentToCurrentMonth: boolean
  ) => void;
  onRemoveRoommateFromRoster: (roommateId: string) => void;
  onToggleRoommateInCurrentMonth: (profile: RoommateProfile, active: boolean) => void;
}

export function RoommateManagerModal({
  isOpen,
  lang,
  roommates,
  activeMonth,
  onClose,
  onAddRoommate,
  onUpdateRoommate,
  onRemoveRoommateFromRoster,
  onToggleRoommateInCurrentMonth,
}: RoommateManagerModalProps) {
  const t = COPY[lang];

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTH, setEditTH] = useState('');
  const [editEN, setEditEN] = useState('');
  const [editRent, setEditRent] = useState('0');
  const [editSplits, setEditSplits] = useState(true);
  const [editColor, setEditColor] = useState(ROOMMATE_COLOR_SWATCHES[0].hex);
  const [editSyncRent, setEditSyncRent] = useState(false);
  const [editError, setEditError] = useState('');

  // Confirm delete state
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  // Add new roommate form state
  const [newTH, setNewTH] = useState('');
  const [newEN, setNewEN] = useState('');
  const [newRent, setNewRent] = useState('3000');
  const [newSplits, setNewSplits] = useState(true);
  const [newColor, setNewColor] = useState(ROOMMATE_COLOR_SWATCHES[4].hex);
  const [activateOnAdd, setActivateOnAdd] = useState(true);
  const [addError, setAddError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setEditingId(null);
      setConfirmRemoveId(null);
      setEditError('');
      setAddError('');
      setNewTH('');
      setNewEN('');
      setNewRent('3000');
      setNewSplits(true);
      setNewColor(
        ROOMMATE_COLOR_SWATCHES[roommates.length % ROOMMATE_COLOR_SWATCHES.length].hex
      );
      setActivateOnAdd(true);
    }
  }, [isOpen, roommates.length]);

  if (!isOpen) return null;

  const monthLabel = activeMonth ? getMonthLabel(activeMonth, lang) : '';

  const startEdit = (profile: RoommateProfile) => {
    setConfirmRemoveId(null);
    setEditingId(profile.id);
    setEditTH(profile.labelTH);
    setEditEN(profile.labelEN);
    setEditRent(String(profile.defaultRent));
    setEditSplits(profile.splitsUtilities);
    setEditColor(profile.color || getDefaultColorForMemberId(profile.id));
    setEditSyncRent(false);
    setEditError('');
  };

  const handleSaveEdit = (profile: RoommateProfile) => {
    const cleanTH = editTH.trim();
    const cleanEN = editEN.trim();
    if (!cleanTH || !cleanEN) {
      setEditError(t.roommateNameRequired);
      return;
    }
    const parsedRent = Math.max(0, Math.round(Number(editRent) || 0));
    onUpdateRoommate(
      {
        ...profile,
        labelTH: cleanTH,
        labelEN: cleanEN,
        defaultRent: parsedRent,
        splitsUtilities: editSplits,
        color: editColor,
      },
      editSyncRent
    );
    setEditingId(null);
    setEditError('');
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTH = newTH.trim();
    const cleanEN = newEN.trim();
    if (!cleanTH || !cleanEN) {
      setAddError(t.roommateNameRequired);
      return;
    }

    const exists = roommates.some(
      (r) =>
        r.id.toLowerCase() === cleanTH.toLowerCase() ||
        r.labelTH.toLowerCase() === cleanTH.toLowerCase() ||
        r.labelEN.toLowerCase() === cleanEN.toLowerCase()
    );
    if (exists) {
      setAddError(t.roommateDuplicateError);
      return;
    }

    const parsedRent = Math.max(0, Math.round(Number(newRent) || 0));
    onAddRoommate(
      {
        id: cleanTH,
        labelTH: cleanTH,
        labelEN: cleanEN,
        defaultRent: parsedRent,
        splitsUtilities: newSplits,
        color: newColor,
      },
      activateOnAdd
    );

    setNewTH('');
    setNewEN('');
    setNewRent('3000');
    setNewSplits(true);
    setNewColor(
      ROOMMATE_COLOR_SWATCHES[(roommates.length + 1) % ROOMMATE_COLOR_SWATCHES.length].hex
    );
    setAddError('');
  };

  const renderColorPicker = (
    selectedHex: string,
    onSelect: (hex: string) => void
  ) => (
    <div className="space-y-1.5">
      <div className="text-[11px] text-zinc-400">{t.roommateColorLabel}</div>
      <div className="flex flex-wrap items-center gap-2">
        {ROOMMATE_COLOR_SWATCHES.map((swatch) => {
          const isSelected =
            swatch.hex.toUpperCase() === (selectedHex || '').toUpperCase();
          const swatchLabel = lang === 'th' ? swatch.labelTH : swatch.labelEN;
          return (
            <button
              key={swatch.hex}
              type="button"
              onClick={() => onSelect(swatch.hex)}
              title={swatchLabel}
              aria-label={swatchLabel}
              aria-pressed={isSelected}
              className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${swatch.dotClass} ${
                isSelected
                  ? `ring-2 ring-offset-2 ring-offset-[#0B0E14] ${swatch.ringClass} scale-110`
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              {isSelected && <Check className="w-3.5 h-3.5 text-zinc-950" strokeWidth={3} />}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="roommate-manager-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[calc(100vw-1.5rem)] sm:max-w-lg max-h-[82vh] sm:max-h-[88vh] flex flex-col rounded-2xl bg-[#131822] border border-white/[0.1] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="roommate-manager-title"
                className="font-display text-base font-semibold text-zinc-50"
              >
                {t.roommateManagerTitle}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">{t.roommateManagerSubtitle}</p>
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

        {/* Body */}
        <div className="px-5 py-4 overflow-y-auto space-y-5">
          {/* Existing Roommate Roster */}
          <div className="space-y-2.5">
            {roommates.map((profile) => {
              const isEditing = editingId === profile.id;
              const isConfirmingRemove = confirmRemoveId === profile.id;
              const isActiveInMonth = Boolean(activeMonth?.members[profile.id]);
              const activeCount = activeMonth
                ? Object.keys(activeMonth.members).length
                : 0;
              const canDeactivateInMonth = !isActiveInMonth || activeCount > 1;
              const canRemoveFromRoster = roommates.length > 1;
              const colorToken = getColorTokenByHex(
                profile.color || getDefaultColorForMemberId(profile.id)
              );
              const primaryName = lang === 'th' ? profile.labelTH : profile.labelEN;

              return (
                <div
                  key={profile.id}
                  className={`rounded-xl bg-[#0B0E14] border border-white/[0.08] border-l-4 ${colorToken.borderLeftClass} p-3.5 space-y-3`}
                >
                  {!isEditing ? (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg border text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${colorToken.avatarClass}`}
                            aria-hidden="true"
                          >
                            {getRoommateInitial(primaryName)}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-zinc-100">
                                {primaryName}
                              </span>
                              <span className="text-xs text-zinc-500">
                                ({lang === 'th' ? profile.labelEN : profile.labelTH})
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                              <span className="font-mono-num text-zinc-300">
                                {formatBaht(profile.defaultRent)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  profile.splitsUtilities
                                    ? 'text-emerald-400/90'
                                    : 'text-zinc-400'
                                }
                              >
                                {profile.splitsUtilities
                                  ? t.splitsUtilitiesTag
                                  : t.rentOnlyTag}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(profile)}
                            aria-label={`${t.editBtn} ${profile.labelEN}`}
                            className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg bg-[#131822] border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:border-white/[0.18] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{t.editBtn}</span>
                          </button>

                          {canRemoveFromRoster && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmRemoveId(isConfirmingRemove ? null : profile.id)
                              }
                              title={t.removeFromRoster}
                              aria-label={t.removeFromRoster}
                              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#131822] border border-white/[0.08] text-zinc-400 hover:text-rose-400 hover:border-rose-500/30 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Toggle Active in Current Month */}
                      {activeMonth && (
                        <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-3">
                          <span className="text-xs text-zinc-400">
                            {t.activeInMonth(monthLabel)}
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isActiveInMonth}
                            disabled={!canDeactivateInMonth}
                            onClick={() =>
                              onToggleRoommateInCurrentMonth(profile, !isActiveInMonth)
                            }
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
                              isActiveInMonth ? 'bg-emerald-500' : 'bg-zinc-700'
                            } ${
                              canDeactivateInMonth
                                ? 'cursor-pointer'
                                : 'opacity-45 cursor-not-allowed'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                isActiveInMonth ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>
                      )}

                      {/* Confirm Remove from Roster */}
                      {isConfirmingRemove && (
                        <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-2.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-rose-200">
                            {t.removeFromRosterConfirm}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              className="h-8 px-2.5 rounded-lg bg-zinc-800 text-xs text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                            >
                              {t.cancel}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onRemoveRoommateFromRoster(profile.id);
                                setConfirmRemoveId(null);
                              }}
                              className="h-8 px-2.5 rounded-lg bg-rose-500 text-xs font-semibold text-white hover:bg-rose-400 cursor-pointer"
                            >
                              {t.confirm}
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    /* Inline Edit Form */
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            {t.labelTH}
                          </label>
                          <input
                            type="text"
                            value={editTH}
                            onChange={(e) => {
                              setEditTH(e.target.value);
                              setEditError('');
                            }}
                            className="w-full h-10 rounded-lg bg-[#131822] border border-white/[0.12] px-2.5 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500/60"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            {t.labelEN}
                          </label>
                          <input
                            type="text"
                            value={editEN}
                            onChange={(e) => {
                              setEditEN(e.target.value);
                              setEditError('');
                            }}
                            className="w-full h-10 rounded-lg bg-[#131822] border border-white/[0.12] px-2.5 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500/60"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            {t.defaultRentLabel}
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={100}
                            value={editRent}
                            onChange={(e) => setEditRent(e.target.value)}
                            className="w-full h-10 rounded-lg bg-[#131822] border border-white/[0.12] px-2.5 text-sm font-mono-num text-zinc-100 focus:outline-none focus:border-emerald-500/60"
                          />
                        </div>
                      </div>

                      {renderColorPicker(editColor, setEditColor)}

                      <div className="space-y-2">
                        <label className="flex items-center justify-between gap-3 cursor-pointer">
                          <span className="text-xs text-zinc-300">
                            {t.splitsUtilitiesLabel}
                          </span>
                          <input
                            type="checkbox"
                            checked={editSplits}
                            onChange={(e) => setEditSplits(e.target.checked)}
                            className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                          />
                        </label>

                        {isActiveInMonth &&
                          Number(editRent) !== profile.defaultRent && (
                            <label className="flex items-center justify-between gap-3 cursor-pointer">
                              <span className="text-xs text-sky-300">
                                {t.syncRentToCurrentMonth(monthLabel)}
                              </span>
                              <input
                                type="checkbox"
                                checked={editSyncRent}
                                onChange={(e) => setEditSyncRent(e.target.checked)}
                                className="w-4 h-4 accent-sky-400 rounded cursor-pointer"
                              />
                            </label>
                          )}
                      </div>

                      {editError && (
                        <p className="text-xs text-rose-400">{editError}</p>
                      )}

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="h-9 px-3 rounded-lg bg-[#19202D] border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-zinc-100 cursor-pointer"
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(profile)}
                          className="inline-flex items-center gap-1 h-9 px-3.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{t.save}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add New Roommate Form */}
          <form
            onSubmit={handleAddSubmit}
            className="rounded-xl bg-white/[0.02] border border-dashed border-white/[0.14] p-4 space-y-3.5"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <UserPlus className="w-4 h-4 text-emerald-400" />
              <span>{t.addRoommateTitle}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  {t.labelTH}
                </label>
                <input
                  type="text"
                  value={newTH}
                  onChange={(e) => {
                    setNewTH(e.target.value);
                    setAddError('');
                  }}
                  placeholder="เช่น บอล"
                  className="w-full h-10 rounded-lg bg-[#0B0E14] border border-white/[0.1] px-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  {t.labelEN}
                </label>
                <input
                  type="text"
                  value={newEN}
                  onChange={(e) => {
                    setNewEN(e.target.value);
                    setAddError('');
                  }}
                  placeholder="e.g. Ball"
                  className="w-full h-10 rounded-lg bg-[#0B0E14] border border-white/[0.1] px-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  {t.defaultRentLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={newRent}
                  onChange={(e) => setNewRent(e.target.value)}
                  className="w-full h-10 rounded-lg bg-[#0B0E14] border border-white/[0.1] px-2.5 text-sm font-mono-num text-zinc-100 focus:outline-none focus:border-emerald-500/60"
                />
              </div>
            </div>

            {renderColorPicker(newColor, setNewColor)}

            <div className="space-y-2">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs text-zinc-300">{t.splitsUtilitiesLabel}</span>
                <input
                  type="checkbox"
                  checked={newSplits}
                  onChange={(e) => setNewSplits(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
              </label>

              {activeMonth && (
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-xs text-zinc-400">
                    {t.alsoActivateInMonth(monthLabel)}
                  </span>
                  <input
                    type="checkbox"
                    checked={activateOnAdd}
                    onChange={(e) => setActivateOnAdd(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                  />
                </label>
              )}
            </div>

            {addError && <p className="text-xs text-rose-400">{addError}</p>}

            <button
              type="submit"
              className="w-full h-10 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              {t.addRoommateBtn}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

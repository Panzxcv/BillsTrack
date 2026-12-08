import type { BillKey, RoommateProfile } from '../types';

export interface ColorAccentToken {
  hex: string;
  labelTH: string;
  labelEN: string;
  borderLeftClass: string;
  avatarClass: string;
  pillClass: string;
  dotClass: string;
  ringClass: string;
  textClass: string;
}

export const ROOMMATE_COLOR_SWATCHES: ColorAccentToken[] = [
  {
    hex: '#10B981',
    labelTH: 'เขียวมรกต',
    labelEN: 'Emerald',
    borderLeftClass: 'border-l-emerald-500',
    avatarClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    pillClass: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-500',
    ringClass: 'ring-emerald-400',
    textClass: 'text-emerald-300',
  },
  {
    hex: '#8B5CF6',
    labelTH: 'ม่วงไวโอเล็ต',
    labelEN: 'Violet',
    borderLeftClass: 'border-l-violet-500',
    avatarClass: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
    pillClass: 'bg-violet-500/12 text-violet-300 border-violet-500/30',
    dotClass: 'bg-violet-500',
    ringClass: 'ring-violet-400',
    textClass: 'text-violet-300',
  },
  {
    hex: '#0EA5E9',
    labelTH: 'ฟ้าสกาย',
    labelEN: 'Sky Blue',
    borderLeftClass: 'border-l-sky-500',
    avatarClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    pillClass: 'bg-sky-500/12 text-sky-300 border-sky-500/30',
    dotClass: 'bg-sky-500',
    ringClass: 'ring-sky-400',
    textClass: 'text-sky-300',
  },
  {
    hex: '#F43F5E',
    labelTH: 'ชมพูโรส',
    labelEN: 'Rose',
    borderLeftClass: 'border-l-rose-500',
    avatarClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    pillClass: 'bg-rose-500/12 text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-500',
    ringClass: 'ring-rose-400',
    textClass: 'text-rose-300',
  },
  {
    hex: '#F59E0B',
    labelTH: 'เหลืองอำพัน',
    labelEN: 'Amber',
    borderLeftClass: 'border-l-amber-500',
    avatarClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    pillClass: 'bg-amber-500/12 text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-500',
    ringClass: 'ring-amber-400',
    textClass: 'text-amber-300',
  },
  {
    hex: '#06B6D4',
    labelTH: 'ฟ้าไซแอน',
    labelEN: 'Cyan',
    borderLeftClass: 'border-l-cyan-500',
    avatarClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    pillClass: 'bg-cyan-500/12 text-cyan-300 border-cyan-500/30',
    dotClass: 'bg-cyan-500',
    ringClass: 'ring-cyan-400',
    textClass: 'text-cyan-300',
  },
  {
    hex: '#6366F1',
    labelTH: 'ครามอินดิโก้',
    labelEN: 'Indigo',
    borderLeftClass: 'border-l-indigo-500',
    avatarClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    pillClass: 'bg-indigo-500/12 text-indigo-300 border-indigo-500/30',
    dotClass: 'bg-indigo-500',
    ringClass: 'ring-indigo-400',
    textClass: 'text-indigo-300',
  },
  {
    hex: '#F97316',
    labelTH: 'ส้ม',
    labelEN: 'Orange',
    borderLeftClass: 'border-l-orange-500',
    avatarClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    pillClass: 'bg-orange-500/12 text-orange-300 border-orange-500/30',
    dotClass: 'bg-orange-500',
    ringClass: 'ring-orange-400',
    textClass: 'text-orange-300',
  },
];

export const DEFAULT_MEMBER_COLORS: Record<string, string> = {
  'พี่เอิ้ก': '#10B981', // Emerald / Teal
  'ปั้น': '#8B5CF6', // Violet / Purple
  'เรน': '#0EA5E9', // Sky Blue
  'หยวน': '#F43F5E', // Rose / Pink
};

export function getDefaultColorForMemberId(memberId: string): string {
  if (DEFAULT_MEMBER_COLORS[memberId]) {
    return DEFAULT_MEMBER_COLORS[memberId];
  }
  let hash = 0;
  for (let i = 0; i < memberId.length; i += 1) {
    hash = (hash * 31 + memberId.charCodeAt(i)) >>> 0;
  }
  return ROOMMATE_COLOR_SWATCHES[hash % ROOMMATE_COLOR_SWATCHES.length].hex;
}

export function getColorTokenByHex(hex: string | undefined): ColorAccentToken {
  const normalized = (hex || '').trim().toUpperCase();
  const match = ROOMMATE_COLOR_SWATCHES.find(
    (swatch) => swatch.hex.toUpperCase() === normalized
  );
  return match ?? ROOMMATE_COLOR_SWATCHES[0];
}

export function getRoommateColorToken(
  memberId: string,
  roommates?: RoommateProfile[]
): ColorAccentToken {
  const profile = roommates?.find((r) => r.id === memberId);
  const hex = profile?.color || getDefaultColorForMemberId(memberId);
  return getColorTokenByHex(hex);
}

export function getRoommateInitial(displayName: string): string {
  const clean = displayName.trim();
  if (!clean) return '?';
  // For "P'Eak", show "E" or "P" cleanly
  if (clean.startsWith("P'") && clean.length > 2) {
    return clean.charAt(2).toUpperCase();
  }
  // Skip Thai prefix "พี่" for distinctive avatar initial if followed by name
  if (clean.startsWith('พี่') && clean.length > 3) {
    return clean.charAt(3);
  }
  return clean.charAt(0).toUpperCase();
}

export interface BillCategoryStyle {
  hex: string;
  borderLeftClass: string;
  iconBoxClass: string;
  iconTextClass: string;
  pillClass: string;
}

export const BILL_CATEGORY_STYLES: Record<BillKey, BillCategoryStyle> = {
  rent: {
    hex: '#F59E0B',
    borderLeftClass: 'border-l-amber-500',
    iconBoxClass: 'bg-amber-500/15 border-amber-500/35 text-amber-400',
    iconTextClass: 'text-amber-400',
    pillClass: 'bg-amber-500/12 border-amber-500/30 text-amber-300',
  },
  water: {
    hex: '#06B6D4',
    borderLeftClass: 'border-l-cyan-500',
    iconBoxClass: 'bg-cyan-500/15 border-cyan-500/35 text-cyan-400',
    iconTextClass: 'text-cyan-400',
    pillClass: 'bg-cyan-500/12 border-cyan-500/30 text-cyan-300',
  },
  electricity: {
    hex: '#EAB308',
    borderLeftClass: 'border-l-yellow-500',
    iconBoxClass: 'bg-yellow-500/15 border-yellow-500/35 text-yellow-400',
    iconTextClass: 'text-yellow-400',
    pillClass: 'bg-yellow-500/12 border-yellow-500/30 text-yellow-300',
  },
  internet: {
    hex: '#6366F1',
    borderLeftClass: 'border-l-indigo-500',
    iconBoxClass: 'bg-indigo-500/15 border-indigo-500/35 text-indigo-400',
    iconTextClass: 'text-indigo-400',
    pillClass: 'bg-indigo-500/12 border-indigo-500/30 text-indigo-300',
  },
};

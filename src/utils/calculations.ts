import { CORE_MEMBER_ORDER, UTILITY_SPLITTING_EXCLUDED } from '../data/seedData';
import type {
  BillKey,
  MemberRecord,
  MonthRecord,
  RoommateProfile,
  UtilityBillKey,
} from '../types';

export const BILL_KEYS: BillKey[] = ['rent', 'water', 'electricity', 'internet'];
export const UTILITY_KEYS: UtilityBillKey[] = ['water', 'electricity', 'internet'];

export interface MemberSummary {
  grossTotal: number;
  offering: number;
  netTotal: number;
  collected: number;
  pending: number;
  status: 'paid' | 'partial' | 'unpaid';
  activeItemCount: number;
  paidItemCount: number;
}

export interface MonthSummary {
  outgoingTotal: number;
  outgoingPaidTotal: number;
  outgoingPaidCount: number;
  totalBilledNet: number;
  totalCollected: number;
  totalPending: number;
  collectionPercent: number;
  monthlySurplus: number; // Collected - Outgoing Actual
  projectedRoundingSurplus: number; // Billed Net - Outgoing Actual
}

export function getOrderedMemberIds(
  members: Record<string, MemberRecord>,
  roommates?: RoommateProfile[]
): string[] {
  const keys = Object.keys(members);
  const rosterOrder =
    roommates && roommates.length > 0
      ? roommates.map((r) => r.id)
      : [...CORE_MEMBER_ORDER];

  return keys.sort((a, b) => {
    const idxA = rosterOrder.indexOf(a);
    const idxB = rosterOrder.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });
}

export function isUtilitySplittingMember(
  memberId: string,
  roommates?: RoommateProfile[]
): boolean {
  if (roommates && roommates.length > 0) {
    const found = roommates.find((r) => r.id === memberId);
    if (found) return found.splitsUtilities;
  }
  return !UTILITY_SPLITTING_EXCLUDED.has(memberId);
}

export function getUtilitySplittingCount(
  members: Record<string, MemberRecord>,
  roommates?: RoommateProfile[]
): number {
  const count = Object.keys(members).filter((id) =>
    isUtilitySplittingMember(id, roommates)
  ).length;
  return Math.max(1, count);
}

export function calcDefaultUtilityShare(
  actualAmount: number,
  splittingMemberCount: number
): number {
  if (actualAmount <= 0 || splittingMemberCount <= 0) return 0;
  return Math.ceil(actualAmount / splittingMemberCount);
}

export function calcMemberSummary(member: MemberRecord): MemberSummary {
  const rent = Number(member.rent) || 0;
  const water = Number(member.water) || 0;
  const electricity = Number(member.electricity) || 0;
  const internet = Number(member.internet) || 0;
  const offering = Number(member.offering) || 0;

  const grossTotal = rent + water + electricity + internet;
  const netTotal = Math.max(0, grossTotal - offering);

  const items: Array<{ amount: number; paid: boolean }> = [
    { amount: rent, paid: Boolean(member.paid?.rent) },
    { amount: water, paid: Boolean(member.paid?.water) },
    { amount: electricity, paid: Boolean(member.paid?.electricity) },
    { amount: internet, paid: Boolean(member.paid?.internet) },
  ];

  const activeItems = items.filter((item) => item.amount > 0);
  const paidItemCount = activeItems.filter((item) => item.paid).length;
  const paidItemsSum = items.reduce((sum, item) => sum + (item.paid ? item.amount : 0), 0);

  let collected = 0;
  if (paidItemsSum > 0) {
    collected = Math.max(0, paidItemsSum - offering);
  }
  const pending = Math.max(0, netTotal - collected);

  let status: 'paid' | 'partial' | 'unpaid' = 'unpaid';
  if (activeItems.length === 0 || pending === 0) {
    status = 'paid';
  } else if (paidItemCount > 0) {
    status = 'partial';
  }

  return {
    grossTotal,
    offering,
    netTotal,
    collected,
    pending,
    status,
    activeItemCount: activeItems.length,
    paidItemCount,
  };
}

export function calcMonthSummary(month: MonthRecord): MonthSummary {
  const outgoingTotal =
    (Number(month.outgoingActual.rent) || 0) +
    (Number(month.outgoingActual.water) || 0) +
    (Number(month.outgoingActual.electricity) || 0) +
    (Number(month.outgoingActual.internet) || 0);

  let outgoingPaidTotal = 0;
  let outgoingPaidCount = 0;
  for (const key of BILL_KEYS) {
    if (month.outgoingPaid[key]) {
      outgoingPaidTotal += Number(month.outgoingActual[key]) || 0;
      outgoingPaidCount += 1;
    }
  }

  let totalBilledNet = 0;
  let totalCollected = 0;
  let totalPending = 0;

  for (const member of Object.values(month.members)) {
    const ms = calcMemberSummary(member);
    totalBilledNet += ms.netTotal;
    totalCollected += ms.collected;
    totalPending += ms.pending;
  }

  const collectionPercent =
    totalBilledNet > 0 ? Math.min(100, Math.round((totalCollected / totalBilledNet) * 100)) : 100;

  const monthlySurplus = totalCollected - outgoingTotal;
  const projectedRoundingSurplus = totalBilledNet - outgoingTotal;

  return {
    outgoingTotal,
    outgoingPaidTotal,
    outgoingPaidCount,
    totalBilledNet,
    totalCollected,
    totalPending,
    collectionPercent,
    monthlySurplus,
    projectedRoundingSurplus,
  };
}

export function calcCumulativeSurplus(months: MonthRecord[]): number {
  return months.reduce((sum, month) => sum + calcMonthSummary(month).monthlySurplus, 0);
}

export function applyAutoSplitUtility(
  month: MonthRecord,
  utilityKey: UtilityBillKey,
  newActualAmount: number,
  roommates?: RoommateProfile[]
): MonthRecord {
  const splittingCount = getUtilitySplittingCount(month.members, roommates);
  const perPersonShare = calcDefaultUtilityShare(newActualAmount, splittingCount);

  const updatedMembers: Record<string, MemberRecord> = {};
  for (const [memberId, record] of Object.entries(month.members)) {
    updatedMembers[memberId] = {
      ...record,
      [utilityKey]: isUtilitySplittingMember(memberId, roommates) ? perPersonShare : 0,
      paid: { ...record.paid },
    };
  }

  return {
    ...month,
    outgoingActual: {
      ...month.outgoingActual,
      [utilityKey]: newActualAmount,
    },
    members: updatedMembers,
  };
}

export function recalculateAllUtilitiesForMonth(
  month: MonthRecord,
  roommates?: RoommateProfile[]
): MonthRecord {
  let updated = month;
  for (const key of UTILITY_KEYS) {
    updated = applyAutoSplitUtility(updated, key, updated.outgoingActual[key], roommates);
  }
  return updated;
}

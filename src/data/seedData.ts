import type { MonthRecord, RoommateProfile } from '../types';
import { applyDueDateDefaultsToMonth, DEFAULT_DUE_DATE_DEFAULTS } from '../utils/dueDates';

export const CORE_MEMBER_ORDER = ['พี่เอิ้ก', 'ปั้น', 'เรน', 'หยวน'] as const;

export const FIXED_OUTGOING_RENT = 13500;

export const DEFAULT_RENTS: Record<string, number> = {
  'พี่เอิ้ก': 3000,
  'ปั้น': 7500,
  'เรน': 3000,
  'หยวน': 1000,
};

export const UTILITY_SPLITTING_EXCLUDED = new Set<string>(['หยวน']);

export const DEFAULT_ROOMMATES: RoommateProfile[] = [
  {
    id: 'พี่เอิ้ก',
    labelTH: 'พี่เอิ้ก',
    labelEN: "P'Eark",
    defaultRent: 3000,
    splitsUtilities: true,
    color: '#10B981',
  },
  {
    id: 'ปั้น',
    labelTH: 'ปั้น',
    labelEN: 'Pan',
    defaultRent: 7500,
    splitsUtilities: true,
    color: '#8B5CF6',
  },
  {
    id: 'เรน',
    labelTH: 'เรน',
    labelEN: 'Rain',
    defaultRent: 3000,
    splitsUtilities: true,
    color: '#0EA5E9',
  },
  {
    id: 'หยวน',
    labelTH: 'หยวน',
    labelEN: 'Yuan',
    defaultRent: 1000,
    splitsUtilities: false,
    color: '#F43F5E',
  },
];

export function cloneDefaultRoommates(): RoommateProfile[] {
  return DEFAULT_ROOMMATES.map((r) => ({ ...r }));
}

export const THAI_MONTH_NAMES = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const EN_MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatMonthLabels(year: number, month1Based: number): {
  monthId: string;
  labelTH: string;
  labelEN: string;
} {
  const mm = String(month1Based).padStart(2, '0');
  const yy = String(year).slice(-2);
  const idx = Math.max(0, Math.min(11, month1Based - 1));
  return {
    monthId: `${year}-${mm}`,
    labelTH: `${THAI_MONTH_NAMES[idx]} ${yy}`,
    labelEN: `${EN_MONTH_SHORT[idx]} ${yy}`,
  };
}

export const INITIAL_SEED_MONTHS: MonthRecord[] = [
  {
    monthId: '2026-02',
    labelTH: 'กุมภา 26',
    labelEN: 'Feb 26',
    outgoingActual: { rent: 13500, water: 297, electricity: 1270, internet: 1302 },
    outgoingPaid: { rent: true, water: true, electricity: true, internet: true },
    members: {
      'พี่เอิ้ก': {
        rent: 3000,
        water: 99,
        electricity: 400,
        internet: 434,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'ปั้น': {
        rent: 7500,
        water: 99,
        electricity: 435,
        internet: 434,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'เรน': {
        rent: 3000,
        water: 99,
        electricity: 435,
        internet: 434,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
    },
  },
  {
    monthId: '2026-03',
    labelTH: 'มีนา 26',
    labelEN: 'Mar 26',
    outgoingActual: { rent: 13500, water: 165, electricity: 1383, internet: 651 },
    outgoingPaid: { rent: true, water: true, electricity: true, internet: true },
    members: {
      'พี่เอิ้ก': {
        rent: 3000,
        water: 55,
        electricity: 461,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'ปั้น': {
        rent: 7500,
        water: 55,
        electricity: 461,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'เรน': {
        rent: 3000,
        water: 55,
        electricity: 461,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
    },
  },
  {
    monthId: '2026-04',
    labelTH: 'เมษา 26',
    labelEN: 'Apr 26',
    outgoingActual: { rent: 13500, water: 132, electricity: 1428, internet: 651 },
    outgoingPaid: { rent: true, water: true, electricity: true, internet: true },
    members: {
      'พี่เอิ้ก': {
        rent: 3000,
        water: 44,
        electricity: 476,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'ปั้น': {
        rent: 7500,
        water: 44,
        electricity: 476,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'เรน': {
        rent: 3000,
        water: 44,
        electricity: 476,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
    },
  },
  {
    monthId: '2026-05',
    labelTH: 'พฤษภา 26',
    labelEN: 'May 26',
    outgoingActual: { rent: 13500, water: 99, electricity: 846, internet: 651 },
    outgoingPaid: { rent: true, water: true, electricity: true, internet: true },
    members: {
      'พี่เอิ้ก': {
        rent: 3000,
        water: 33,
        electricity: 282,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'ปั้น': {
        rent: 7500,
        water: 33,
        electricity: 282,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'เรน': {
        rent: 3000,
        water: 33,
        electricity: 282,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
    },
  },
  {
    monthId: '2026-06',
    labelTH: 'มิ.ย 26',
    labelEN: 'Jun 26',
    outgoingActual: { rent: 13500, water: 132, electricity: 1218, internet: 651 },
    outgoingPaid: { rent: true, water: true, electricity: true, internet: true },
    members: {
      'พี่เอิ้ก': {
        rent: 3000,
        water: 44,
        electricity: 406,
        internet: 217,
        offering: 500,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'ปั้น': {
        rent: 7500,
        water: 44,
        electricity: 406,
        internet: 217,
        offering: 1000,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'เรน': {
        rent: 3000,
        water: 44,
        electricity: 406,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'หยวน': {
        rent: 1500,
        water: 0,
        electricity: 0,
        internet: 0,
        offering: 0,
        paid: { rent: true, water: false, electricity: false, internet: false },
      },
    },
  },
  {
    monthId: '2026-07',
    labelTH: 'กรกฎาคม 26',
    labelEN: 'Jul 26',
    outgoingActual: { rent: 13500, water: 198, electricity: 1452, internet: 651 },
    outgoingPaid: { rent: true, water: true, electricity: true, internet: true },
    members: {
      'พี่เอิ้ก': {
        rent: 3000,
        water: 66,
        electricity: 484,
        internet: 217,
        offering: 500,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'ปั้น': {
        rent: 7500,
        water: 66,
        electricity: 484,
        internet: 217,
        offering: 1000,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'เรน': {
        rent: 3000,
        water: 66,
        electricity: 484,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'หยวน': {
        rent: 1500,
        water: 0,
        electricity: 0,
        internet: 0,
        offering: 0,
        paid: { rent: true, water: false, electricity: false, internet: false },
      },
    },
  },
  {
    monthId: '2026-08',
    labelTH: 'สิงหาคม 26',
    labelEN: 'Aug 26',
    outgoingActual: { rent: 13500, water: 198, electricity: 1530, internet: 651 },
    outgoingPaid: { rent: true, water: true, electricity: true, internet: true },
    members: {
      'พี่เอิ้ก': {
        rent: 3000,
        water: 66,
        electricity: 510,
        internet: 217,
        offering: 500,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'ปั้น': {
        rent: 7500,
        water: 66,
        electricity: 510,
        internet: 217,
        offering: 500,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'เรน': {
        rent: 3000,
        water: 66,
        electricity: 510,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'หยวน': {
        rent: 1000,
        water: 0,
        electricity: 0,
        internet: 0,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
    },
  },
  {
    monthId: '2026-09',
    labelTH: 'กันยายน 26',
    labelEN: 'Sep 26',
    outgoingActual: { rent: 13500, water: 198, electricity: 1419, internet: 651 },
    outgoingPaid: { rent: true, water: true, electricity: true, internet: true },
    members: {
      'พี่เอิ้ก': {
        rent: 3000,
        water: 66,
        electricity: 473,
        internet: 217,
        offering: 300,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'ปั้น': {
        rent: 7500,
        water: 66,
        electricity: 473,
        internet: 217,
        offering: 500,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'เรน': {
        rent: 3000,
        water: 66,
        electricity: 473,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'หยวน': {
        rent: 1000,
        water: 0,
        electricity: 0,
        internet: 0,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
    },
  },
  {
    monthId: '2026-10',
    labelTH: 'ตุลาคม 26',
    labelEN: 'Oct 26',
    outgoingActual: { rent: 13500, water: 132, electricity: 1047, internet: 651 },
    outgoingPaid: { rent: true, water: true, electricity: true, internet: true },
    members: {
      'พี่เอิ้ก': {
        rent: 3000,
        water: 44,
        electricity: 349,
        internet: 217,
        offering: 300,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'ปั้น': {
        rent: 7500,
        water: 44,
        electricity: 349,
        internet: 217,
        offering: 500,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'เรน': {
        rent: 3000,
        water: 44,
        electricity: 349,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
      },
      'หยวน': {
        rent: 1000,
        water: 0,
        electricity: 0,
        internet: 0,
        offering: 0,
        paid: { rent: true, water: false, electricity: false, internet: false },
      },
    },
  },
  {
    monthId: '2026-11',
    labelTH: 'พฤศจิกายน 26',
    labelEN: 'Nov 26',
    outgoingActual: { rent: 13500, water: 165, electricity: 1295, internet: 650 },
    outgoingPaid: { rent: false, water: true, electricity: true, internet: false },
    outgoingDueDates: {
      rent: '2026-12-05',
      water: '2026-12-05',
      electricity: '2026-12-05',
      internet: '2026-12-05',
    },
    members: {
      'พี่เอิ้ก': {
        rent: 3000,
        water: 55,
        electricity: 432,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: false, electricity: false, internet: false },
        dueDate: '2026-12-03',
      },
      'ปั้น': {
        rent: 7500,
        water: 55,
        electricity: 432,
        internet: 217,
        offering: 0,
        paid: { rent: false, water: false, electricity: false, internet: false },
        dueDate: '2026-12-03',
      },
      'เรน': {
        rent: 3000,
        water: 55,
        electricity: 432,
        internet: 217,
        offering: 0,
        paid: { rent: true, water: true, electricity: true, internet: true },
        dueDate: '2026-12-03',
      },
    },
  },
];

export function cloneSeedMonths(): MonthRecord[] {
  return INITIAL_SEED_MONTHS.map((m) =>
    applyDueDateDefaultsToMonth(
      {
        ...m,
        outgoingActual: { ...m.outgoingActual },
        outgoingPaid: { ...m.outgoingPaid },
        outgoingDueDates: m.outgoingDueDates ? { ...m.outgoingDueDates } : undefined,
        members: Object.fromEntries(
          Object.entries(m.members).map(([k, v]) => [
            k,
            {
              ...v,
              paid: { ...v.paid },
            },
          ])
        ),
      },
      DEFAULT_DUE_DATE_DEFAULTS
    )
  );
}

export const CORE_MONTH_IDS = new Set<string>(
  INITIAL_SEED_MONTHS.map((m) => m.monthId)
);

export function isCoreMonthId(monthId: string): boolean {
  return CORE_MONTH_IDS.has(monthId);
}

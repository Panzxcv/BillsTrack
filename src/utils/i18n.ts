import type {
  BillKey,
  Language,
  MemberRecord,
  MonthRecord,
  RoommateProfile,
} from '../types';
import { calcMemberSummary } from './calculations';
import { evaluateDueStatus, formatShortDueDate } from './dueDates';

export const MEMBER_NAMES: Record<string, { th: string; en: string }> = {
  'พี่เอิ้ก': { th: 'พี่เอิ้ก', en: "P'Eak" },
  'ปั้น': { th: 'ปั้น', en: 'Pan' },
  'เรน': { th: 'เรน', en: 'Rain' },
  'หยวน': { th: 'หยวน', en: 'Yuan' },
};

export function getMemberDisplayName(
  memberId: string,
  lang: Language,
  roommates?: RoommateProfile[]
): string {
  if (roommates && roommates.length > 0) {
    const found = roommates.find((r) => r.id === memberId);
    if (found) {
      return lang === 'th' ? found.labelTH : found.labelEN;
    }
  }
  return MEMBER_NAMES[memberId]?.[lang] ?? memberId;
}

export function getMonthLabel(month: MonthRecord, lang: Language): string {
  return lang === 'th' ? month.labelTH : month.labelEN;
}

export function formatBaht(amount: number, options?: { signed?: boolean }): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded).toLocaleString('en-US');
  if (options?.signed) {
    if (rounded > 0) return `+฿${absFormatted}`;
    if (rounded < 0) return `-฿${absFormatted}`;
    return `฿0`;
  }
  return rounded < 0 ? `-฿${absFormatted}` : `฿${absFormatted}`;
}

export const COPY = {
  th: {
    appTitle: 'BillsTrack',
    localMode: 'โหมดออฟไลน์',
    firebaseLive: 'Firebase Live',
    connecting: 'กำลังเชื่อมต่อ...',
    syncError: 'เชื่อมต่อผิดพลาด',
    viewOnly: 'ดูอย่างเดียว',
    adminActive: 'โหมดแอดมิน (ปั้น)',
    unlockAdmin: 'ปลดล็อกแอดมิน',
    lockAdmin: 'ล็อกกลับเป็นดูอย่างเดียว',
    settings: 'ตั้งค่า',
    newMonth: 'เพิ่มเดือน',
    // KPI
    kpiExpenseTitle: 'รายจ่ายสุทธิ',
    kpiExpenseSub: (paid: number, total: number) => `จ่ายผู้ให้บริการแล้ว ${paid}/${total} รายการ`,
    kpiCollectedTitle: 'เก็บแล้ว / รอโอน',
    kpiCollectedLabel: 'เก็บแล้ว',
    kpiPendingLabel: 'รอโอน',
    kpiSurplusTitle: 'สุทธิคงเหลือ',
    kpiSurplusThisMonth: 'เดือนนี้',
    kpiSurplusAllTime: 'สะสมทั้งหมด',
    kpiSurplusHint: (val: string) => `เมื่อเก็บครบ: ${val}`,
    // Sections
    sectionCollections: 'รายรับ (หารค่าใช้จ่าย)',
    sectionOutgoing: 'รายจ่ายจริง (โอนออก)',
    autoSplitAll: 'คำนวณหารค่าน้ำไฟเน็ตอัตโนมัติ',
    addYuan: 'เพิ่มหยวนเดือนนี้',
    removeYuan: 'เอาหยวนออก',
    rentOnlyTag: 'เฉพาะค่าเช่า',
    // Bills
    bills: {
      rent: 'ค่าเช่าห้อง',
      water: 'ค่าน้ำ',
      electricity: 'ค่าไฟ',
      internet: 'ค่าเน็ต',
    } as Record<BillKey, string>,
    offering: 'เงินถวาย (หักออก)',
    netTotal: 'ยอดสุทธิที่ต้องโอน',
    remainingDue: 'ค้างชำระ',
    paid: 'จ่ายแล้ว',
    unpaid: 'ยังไม่จ่าย',
    partial: 'จ่ายบางส่วน',
    markAllPaid: 'ติ๊กจ่ายครบทั้งหมด',
    unmarkAll: 'ยกเลิกจ่ายทั้งหมด',
    copyLine: 'คัดลอกส่ง LINE',
    copiedLine: (name: string) => `คัดลอกบิลของ ${name} สำหรับ LINE แล้ว`,
    outgoingTotal: 'รวมรายจ่ายจริงเดือนนี้',
    outgoingPaidProgress: (paidAmt: string, totalAmt: string) => `โอนแล้ว ${paidAmt} จาก ${totalAmt}`,
    perPersonHint: (count: number, share: string) => `หาร ${count} คน = ${share}/คน`,
    overrideHint: 'ปรับยอดเอง',
    resetAuto: 'คืนค่าหารอัตโนมัติ',
    viewOnlyBanner: 'โหมดดูอย่างเดียว — ปลดล็อกไอคอนกุญแจด้านบนเพื่อแก้ไขยอดหรือติ๊กสถานะ',
    // PIN Modal
    pinTitle: 'ปลดล็อกโหมดแอดมิน',
    pinSubtitle: 'กรอกรหัส PIN 4 หลักของปั้น เพื่อแก้ไขยอดและอัปเดตสถานะการจ่าย',
    pinWrong: 'รหัส PIN ไม่ถูกต้อง ลองใหม่อีกครั้ง',
    pinUnlockedToast: 'ปลดล็อกโหมดแอดมินแล้ว',
    pinLockedToast: 'ล็อกกลับเป็นโหมดดูอย่างเดียวแล้ว',
    pinDefaultHint: 'รหัสเริ่มต้น: 1234',
    cancel: 'ยกเลิก',
    confirm: 'ยืนยัน',
    save: 'บันทึก',
    close: 'ปิด',
    // New Month Modal
    newMonthTitle: 'สร้างบิลเดือนใหม่',
    newMonthSubtitle: 'คัดลอกค่าเช่าและค่าเน็ตประจำจากเดือนล่าสุดให้อัตโนมัติ',
    selectYear: 'ปี (ค.ศ.)',
    selectMonth: 'เดือน',
    includeYuan: 'รวม "หยวน" ในเดือนนี้ (เฉพาะค่าเช่า)',
    yuanRentAmount: 'ค่าเช่าของหยวน (฿)',
    previewCopied: 'ยอดที่จะคัดลอกมา',
    monthExistsError: 'มีข้อมูลของเดือนนี้อยู่แล้ว',
    createMonth: 'สร้างเดือนนี้',
    monthCreatedToast: (label: string) => `สร้างบิลเดือน ${label} เรียบร้อย`,
    deleteMonth: 'ลบเดือนนี้',
    deleteMonthConfirm: (label: string) => `ยืนยันการลบข้อมูลเดือน ${label}?`,
    monthDeletedToast: (label: string) => `ลบเดือน ${label} แล้ว`,
    // Settings Modal
    settingsTitle: 'ตั้งค่าระบบและซิงค์ข้อมูล',
    tabFirebase: 'Firebase Sync',
    tabAdmin: 'รหัส PIN & ข้อมูล',
    firebaseDesc:
      'วางโค้ด firebaseConfig (JSON หรือ JS Object) จาก Firebase Console หรือกรอกทีละช่องด้านล่าง เพื่อซิงค์ข้อมูลแบบเรียลไทม์ผ่าน Firestore',
    firebasePasteLabel: 'วาง firebaseConfig ที่นี่ (รองรับทั้ง JSON และ JS Object)',
    firebasePastePlaceholder:
      '{\n  "apiKey": "AIza...",\n  "authDomain": "your-app.firebaseapp.com",\n  "projectId": "your-app",\n  "storageBucket": "...",\n  "messagingSenderId": "...",\n  "appId": "..."\n}',
    parseAndFill: 'อ่านค่าจากข้อความ',
    parseSuccess: 'อ่านค่า firebaseConfig สำเร็จ',
    parseError: 'ไม่พบค่า apiKey และ projectId ในข้อความที่วาง',
    saveConnectFirebase: 'บันทึกและเชื่อมต่อ Firebase',
    disconnectFirebase: 'ตัดการเชื่อมต่อ (ใช้ Local Mode)',
    pushLocalToCloud: 'ส่งข้อมูลในเครื่องขึ้น Firebase',
    pushCloudSuccess: 'ซิงค์ข้อมูลขึ้น Firebase เรียบร้อยแล้ว',
    firebaseSavedToast: 'บันทึกการตั้งค่า Firebase แล้ว',
    firebaseDisconnectedToast: 'สลับกลับเป็น Local Mode แล้ว',
    firebaseStatusLocal: 'กำลังทำงานแบบ LocalStorage (ไม่ต้องใช้คีย์)',
    firebaseStatusLive: 'เชื่อมต่อ Firestore สำเร็จ — ซิงค์แบบเรียลไทม์',
    firebaseStatusEnv: 'เชื่อมต่อผ่าน Environment Variables',
    changePinTitle: 'เปลี่ยนรหัส PIN แอดมิน (4 หลัก)',
    currentPinLabel: 'รหัส PIN ปัจจุบัน',
    newPinLabel: 'รหัส PIN ใหม่ (ตัวเลข 4 หลัก)',
    updatePin: 'อัปเดตรหัส PIN',
    pinUpdatedToast: 'อัปเดตรหัส PIN ใหม่เรียบร้อยแล้ว',
    pinInvalidLength: 'กรุณากรอกตัวเลข 4 หลัก',
    pinCurrentWrong: 'รหัส PIN ปัจจุบันไม่ถูกต้อง',
    dataToolsTitle: 'สำรองข้อมูล',
    dataToolsDesc:
      'ข้อมูลหลักเดือน กุมภา 26 – พฤศจิกายน 26 รวมอยู่ในระบบแล้วและไม่สามารถลบได้ คุณสามารถส่งออกไฟล์สำรอง (.json) ได้ทุกเมื่อ',
    exportJsonBtn: 'ส่งออกข้อมูลสำรอง (.json)',
    adminRequiredNote: 'ต้องปลดล็อกโหมดแอดมินก่อนใช้งานส่วนนี้',
    // Google Auth & Admin Whitelist
    signInGoogle: 'เข้าสู่ระบบ Google',
    signInGoogleShort: 'Google',
    signOut: 'ออกจากระบบ',
    adminBadge: 'แอดมิน',
    viewOnlyNotAdmin: 'ดูอย่างเดียว (ไม่ใช่แอดมิน)',
    googleAuthWelcomeAdmin: (name: string) => `ยินดีต้อนรับ ${name} — ปลดล็อกโหมดแอดมินแล้ว`,
    googleAuthClaimedAdmin: (email: string) => `ตั้งค่า ${email} เป็นแอดมินหลักเรียบร้อยแล้ว`,
    googleAuthNotAdmin: 'เข้าสู่ระบบแล้ว (โหมดดูอย่างเดียว — อีเมลไม่อยู่ในรายชื่อแอดมิน)',
    googleAuthSignedOut: 'ออกจากระบบ Google แล้ว',
    googleAuthPopupBlocked: 'ป๊อปอัป Google ถูกบล็อกในหน้าต่างนี้ — ใช้รหัส PIN 4 หลักแทนได้',
    googleAuthUnavailable: 'ยังไม่ได้เชื่อมต่อ Firebase — เปิดตั้งค่าหรือใช้รหัส PIN แทน',
    googleAuthError: (msg: string) => `เข้าสู่ระบบ Google ไม่สำเร็จ: ${msg}`,
    adminEmailsTitle: 'อีเมลแอดมินที่ได้รับอนุญาต',
    adminEmailsDesc:
      'คั่นหลายอีเมลด้วยเครื่องหมายจุลภาค (,) หรือขึ้นบรรทัดใหม่ — ผู้ใช้ที่ล็อกอินด้วยอีเมลเหล่านี้จะปลดล็อกโหมดแอดมินอัตโนมัติ',
    adminEmailsPlaceholder: 'pun@gmail.com, co-admin@gmail.com',
    saveAdminEmails: 'บันทึกรายชื่อแอดมิน',
    adminEmailsSavedToast: 'บันทึกรายชื่ออีเมลแอดมินแล้ว',
    adminEmailsInvalid: 'กรุณากรอกรูปแบบอีเมลที่ถูกต้อง',
    signedInAs: 'เข้าสู่ระบบด้วย',
    authHelpTitle: 'เข้าสู่ระบบ Google ไม่สำเร็จ',
    authUnauthorizedDomainHelp: (domain: string) =>
      `โดเมน "${domain}" ยังไม่ได้รับอนุญาตใน Firebase — ไปที่ Firebase Console → Authentication → Settings → Authorized domains แล้วเพิ่มโดเมนนี้`,
    authProviderDisabledHelp:
      'ยังไม่ได้เปิดใช้งาน Google Sign-In ใน Firebase — ไปที่ Firebase Console → Authentication → Sign-in method แล้วเปิดใช้ Google',
    authPopupBlockedHelp:
      'เบราว์เซอร์หรือหน้าต่างพรีวิวบล็อกป๊อปอัป Google — ลองเปิดแอปในแท็บใหม่ หรือใช้รหัส PIN 4 หลักแทน',
    copyDomain: 'คัดลอกโดเมนนี้',
    domainCopied: 'คัดลอกโดเมนแล้ว',
    openFirebaseConsole: 'เปิด Firebase Console',
    openInNewTab: 'เปิดแอปในแท็บใหม่',
    usePinFallback: 'ใช้รหัส PIN แทน',
    // Roommate Management
    editRoommates: 'จัดการสมาชิก',
    roommateManagerTitle: 'จัดการสมาชิกห้อง',
    roommateManagerSubtitle: 'แก้ไขชื่อ ค่าเช่าประจำ สิทธิ์หารค่าน้ำไฟเน็ต และเปิด/ปิดสมาชิกในเดือนนี้',
    splitsUtilitiesTag: 'หารน้ำไฟเน็ต',
    activeInMonth: (monthLabel: string) => `อยู่ในเดือน ${monthLabel}`,
    addRoommateTitle: 'เพิ่มสมาชิกใหม่',
    labelTH: 'ชื่อภาษาไทย',
    labelEN: 'ชื่อภาษาอังกฤษ (EN)',
    defaultRentLabel: 'ค่าเช่าประจำ (฿)',
    splitsUtilitiesLabel: 'ร่วมหารค่าน้ำ / ค่าไฟ / ค่าเน็ต',
    alsoActivateInMonth: (monthLabel: string) => `เปิดใช้งานในเดือน ${monthLabel} ทันที`,
    addRoommateBtn: 'เพิ่มสมาชิก',
    editBtn: 'แก้ไข',
    removeFromMonth: 'นำออกจากเดือนนี้',
    removeFromRoster: 'ลบออกจากรายชื่อ',
    removeFromRosterConfirm: 'ลบออกจากรายชื่อถาวร? (บิลเดือนเก่าจะไม่เสียหาย)',
    roommateAddedToast: (name: string) => `เพิ่ม ${name} เรียบร้อยแล้ว`,
    roommateUpdatedToast: (name: string) => `อัปเดตข้อมูล ${name} แล้ว`,
    roommateRemovedToast: (name: string) => `ลบ ${name} ออกจากรายชื่อแล้ว`,
    roommateToggledOnToast: (name: string) => `เพิ่ม ${name} ในเดือนนี้และคำนวณหารใหม่แล้ว`,
    roommateToggledOffToast: (name: string) => `นำ ${name} ออกจากเดือนนี้และคำนวณหารใหม่แล้ว`,
    roommateNameRequired: 'กรุณากรอกทั้งชื่อภาษาไทยและภาษาอังกฤษ',
    roommateDuplicateError: 'มีสมาชิกชื่อนี้อยู่ในรายชื่อแล้ว',
    selectMembersForMonth: 'เลือกสมาชิกสำหรับเดือนนี้',
    syncRentToCurrentMonth: (monthLabel: string) => `อัปเดตค่าเช่าในเดือน ${monthLabel} ด้วย`,
    roommateRosterSummary: (total: number, active: number) =>
      `สมาชิกทั้งหมด ${total} คน · อยู่ในเดือนนี้ ${active} คน`,
    // Due Dates & Reminders
    dueDateLabel: 'วันครบกำหนด',
    noDueDate: 'ยังไม่กำหนดวัน',
    overdueBy: (days: number) => `เกินกำหนด ${days} วัน`,
    dueToday: 'ครบกำหนดวันนี้',
    dueInDays: (days: number) => `ครบกำหนดใน ${days} วัน`,
    dueOnDate: (formatted: string) => `ครบกำหนด ${formatted}`,
    remindersTitle: 'การแจ้งเตือนกำหนดชำระ',
    remindersEmpty: 'ไม่มีรายการค้างชำระที่ใกล้ถึงหรือเกินกำหนด',
    remindersOverdueSection: 'เกินกำหนดชำระ',
    remindersDueSoonSection: 'ครบกำหนดภายใน 3 วัน',
    remindersUpcomingSection: 'กำหนดชำระถัดไป',
    remindersOutgoingTag: 'รายจ่าย',
    remindersRoommateTag: 'รายรับ',
    alertBannerOverdueAndSoon: (overdue: number, soon: number) =>
      `มี ${overdue} รายการเกินกำหนด และ ${soon} รายการครบกำหนดภายใน 3 วัน`,
    alertBannerOverdueOnly: (overdue: number) =>
      `มี ${overdue} รายการที่เกินกำหนดชำระแล้ว`,
    alertBannerSoonOnly: (soon: number) =>
      `มี ${soon} รายการจะครบกำหนดชำระภายใน 3 วัน`,
    viewReminders: 'ดูรายการทั้งหมด',
    dismiss: 'ปิดการแจ้งเตือน',
    addCalendarReminder: 'เพิ่มลงปฏิทิน (.ics)',
    addMonthCalendarReminder: 'เพิ่มเตือนทั้งเดือน (.ics)',
    monthCalendarAddedToast: (monthLabel: string, dueFormatted: string) =>
      `ดาวน์โหลดเตือนปฏิทินทั้งเดือน ${monthLabel} แล้ว (อิงวันครบกำหนด ${dueFormatted})`,
    calendarAddedToast: (name: string) =>
      `ดาวน์โหลดเตือนปฏิทิน (.ics) สำหรับ ${name} แล้ว (แจ้งเตือนล่วงหน้า 2 วัน 09:00 น.)`,
    browserRemindersTitle: 'แจ้งเตือนผ่านเบราว์เซอร์',
    browserRemindersDesc:
      'ส่งการแจ้งเตือนในเครื่องเมื่อเปิดแอป หากมีรายการที่ใกล้ถึงหรือเกินกำหนดชำระ (ไม่เกิน 1 ครั้งต่อวันต่อรายการ)',
    enableBrowserReminders: 'เปิดแจ้งเตือนเบราว์เซอร์',
    disableBrowserReminders: 'ปิดแจ้งเตือนเบราว์เซอร์',
    browserRemindersEnabled: 'เปิดใช้งานแจ้งเตือนเบราว์เซอร์แล้ว',
    browserRemindersUnsupported: 'เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน',
    browserRemindersDenied: 'ถูกปฏิเสธสิทธิ์การแจ้งเตือน — กรุณาอนุญาตในการตั้งค่าเบราว์เซอร์',
    reminderLeadTimeLabel: 'แจ้งเตือนล่วงหน้า',
    leadDaysOption: (days: number) => `${days} วัน`,
    dueDateDefaultsTitle: 'วันครบกำหนดเริ่มต้น (รายเดือน)',
    dueDateDefaultsDesc:
      'กำหนดวันที่ของเดือนบิลสำหรับสมาชิก และวันที่ของเดือนถัดไปสำหรับรายจ่าย (ค่าเริ่มต้น: วันที่ 5 ของเดือนถัดไป) เพื่อให้เดือนใหม่กรอกให้อัตโนมัติ',
    roommateDefaultDayLabel: 'วันครบกำหนดสมาชิก — เดือนบิล (วันที่ 1–31)',
    outgoingDefaultDaysLabel: 'วันครบกำหนดรายจ่าย — เดือนถัดไป (วันที่ 1–31)',
    saveDueDefaultsBtn: 'บันทึกค่าเริ่มต้น',
    applyDefaultsCurrentMonth: 'ใช้กับเดือนนี้',
    applyDefaultsAllMonths: 'ใช้กับทุกเดือน',
    setAllOutgoingFifthNextMonth: 'ตั้งทั้งหมดเป็นวันที่ 5 เดือนถัดไป',
    setAllOutgoingFifthToast: (monthLabel: string, dateFormatted: string) =>
      `ตั้งวันครบกำหนดรายจ่ายทั้งหมดของ ${monthLabel} เป็น ${dateFormatted} แล้ว`,
    dueDefaultsSavedToast: 'บันทึกวันครบกำหนดเริ่มต้นแล้ว',
    dueDefaultsAppliedCurrentToast: (monthLabel: string) =>
      `อัปเดตวันครบกำหนดเริ่มต้นให้เดือน ${monthLabel} แล้ว`,
    dueDefaultsAppliedAllToast: 'อัปเดตวันครบกำหนดเริ่มต้นให้ทุกเดือนแล้ว',
    previewDueDates: (roommateDate: string, outgoingDate: string) =>
      `ครบกำหนดสมาชิก ${roommateDate} · รายจ่าย ${outgoingDate}`,
    // Grouped Reminders, Filters, Quick Mark Paid & Color Picker
    remindersSectionRoommates: 'รายรับค้างชำระ',
    remindersSectionBills: 'รายจ่ายค้างชำระ',
    filterAll: 'ทั้งหมด',
    filterRoommates: 'สมาชิก',
    filterBills: 'บิลรายจ่าย',
    filterOverdueOnly: 'เกินกำหนด',
    remindersFilteredEmpty: 'ไม่มีรายการในตัวกรองนี้',
    quickMarkPaid: 'ติ๊กจ่ายแล้ว',
    quickMarkedPaidToast: (name: string, monthLabel: string) =>
      `บันทึกจ่ายครบแล้ว: ${name} (${monthLabel})`,
    roommateColorLabel: 'สีประจำตัวสมาชิก',
    // Mobile/Tablet Segmented Switcher & Compact Controls
    tabOverview: 'ภาพรวม',
    tabRoommates: 'รายรับ',
    tabBills: 'รายจ่าย',
    whoStillOwesTitle: 'ยอดค้างโอนเดือนนี้',
    allRoommatesSettled: 'สมาชิกทุกคนจ่ายครบแล้วในเดือนนี้',
    outgoingStatusLabel: 'สถานะรายจ่ายเดือนนี้',
    viewAllRoommates: 'ดูสมาชิกทั้งหมด',
    viewAllBills: 'ดูรายจ่ายทั้งหมด',
    compactItemsBtn: 'ย่อรายการ',
    expandItemsBtn: 'ขยายทั้งหมด',
    compactHiddenSummary: (paidCount: number, zeroCount: number) => {
      const parts: string[] = [];
      if (paidCount > 0) parts.push(`จ่ายแล้ว ${paidCount}`);
      if (zeroCount > 0) parts.push(`฿0 จำนวน ${zeroCount}`);
      return parts.join(' · ');
    },
    compactAllSettledSummary: (count: number) => `จ่ายครบ ${count} รายการแล้ว`,
    showDetails: 'ดูรายละเอียด',
    hideDetails: 'ย่อกลับ',
  },
  en: {
    appTitle: 'BillsTrack',
    localMode: 'Local Mode',
    firebaseLive: 'Firebase Live',
    connecting: 'Connecting...',
    syncError: 'Sync Error',
    viewOnly: 'View Only',
    adminActive: 'Admin (Pan)',
    unlockAdmin: 'Unlock Admin',
    lockAdmin: 'Lock to View-Only',
    settings: 'Settings',
    newMonth: 'New Month',
    // KPI
    kpiExpenseTitle: 'Total Expense',
    kpiExpenseSub: (paid: number, total: number) => `${paid}/${total} outgoing bills paid`,
    kpiCollectedTitle: 'Collected / Pending',
    kpiCollectedLabel: 'Collected',
    kpiPendingLabel: 'Pending',
    kpiSurplusTitle: 'Net Surplus',
    kpiSurplusThisMonth: 'This Month',
    kpiSurplusAllTime: 'All-Time Pool',
    kpiSurplusHint: (val: string) => `When fully paid: ${val}`,
    // Sections
    sectionCollections: 'Roommate Collections',
    sectionOutgoing: 'Outgoing Bills',
    autoSplitAll: 'Auto-Split Utilities',
    addYuan: 'Add Yuan',
    removeYuan: 'Remove Yuan',
    rentOnlyTag: 'Rent only',
    // Bills
    bills: {
      rent: 'Rent',
      water: 'Water',
      electricity: 'Electricity',
      internet: 'Internet',
    } as Record<BillKey, string>,
    offering: 'Offering Deduction',
    netTotal: 'Net Total Owed',
    remainingDue: 'Remaining Due',
    paid: 'Paid',
    unpaid: 'Unpaid',
    partial: 'Partial',
    markAllPaid: 'Mark All Paid',
    unmarkAll: 'Unmark All',
    copyLine: 'Copy for LINE',
    copiedLine: (name: string) => `Copied ${name}'s LINE summary`,
    outgoingTotal: 'Total Outgoing Actual',
    outgoingPaidProgress: (paidAmt: string, totalAmt: string) => `Paid ${paidAmt} of ${totalAmt}`,
    perPersonHint: (count: number, share: string) => `Split ${count} = ${share}/ea`,
    overrideHint: 'Custom',
    resetAuto: 'Reset auto-split',
    viewOnlyBanner: 'View-Only Mode — tap the lock icon above to edit amounts or toggle payments',
    // PIN Modal
    pinTitle: 'Unlock Admin Mode',
    pinSubtitle: "Enter Pan's 4-digit PIN to edit bills, toggle payments, and manage months.",
    pinWrong: 'Incorrect PIN. Please try again.',
    pinUnlockedToast: 'Admin Mode unlocked',
    pinLockedToast: 'Switched back to View-Only Mode',
    pinDefaultHint: 'Default PIN: 1234',
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save',
    close: 'Close',
    // New Month Modal
    newMonthTitle: 'Create New Month',
    newMonthSubtitle: 'Recurring rent and internet are copied automatically from the latest month.',
    selectYear: 'Year',
    selectMonth: 'Month',
    includeYuan: 'Include Yuan this month (Rent only)',
    yuanRentAmount: "Yuan's Rent (฿)",
    previewCopied: 'Copied recurring amounts',
    monthExistsError: 'This month already exists',
    createMonth: 'Create Month',
    monthCreatedToast: (label: string) => `Created ${label}`,
    deleteMonth: 'Delete Month',
    deleteMonthConfirm: (label: string) => `Delete ${label} permanently?`,
    monthDeletedToast: (label: string) => `Deleted ${label}`,
    // Settings Modal
    settingsTitle: 'Settings & Sync',
    tabFirebase: 'Firebase Sync',
    tabAdmin: 'PIN & Data',
    firebaseDesc:
      'Paste your firebaseConfig (JSON or JS object) from Firebase Console or fill in the fields below to enable real-time Firestore sync.',
    firebasePasteLabel: 'Paste firebaseConfig (JSON or JS object)',
    firebasePastePlaceholder:
      '{\n  "apiKey": "AIza...",\n  "authDomain": "your-app.firebaseapp.com",\n  "projectId": "your-app",\n  "storageBucket": "...",\n  "messagingSenderId": "...",\n  "appId": "..."\n}',
    parseAndFill: 'Parse & Fill Fields',
    parseSuccess: 'Parsed firebaseConfig successfully',
    parseError: 'Could not find apiKey and projectId in pasted text',
    saveConnectFirebase: 'Save & Connect Firebase',
    disconnectFirebase: 'Disconnect (Use Local Mode)',
    pushLocalToCloud: 'Push Local Data to Firebase',
    pushCloudSuccess: 'Pushed local months to Firebase',
    firebaseSavedToast: 'Firebase configuration saved',
    firebaseDisconnectedToast: 'Switched back to Local Mode',
    firebaseStatusLocal: 'Running in LocalStorage Mode (no keys required)',
    firebaseStatusLive: 'Connected to Firestore — syncing live',
    firebaseStatusEnv: 'Connected via Environment Variables',
    changePinTitle: 'Change Admin PIN (4 digits)',
    currentPinLabel: 'Current PIN',
    newPinLabel: 'New PIN (4 digits)',
    updatePin: 'Update PIN',
    pinUpdatedToast: 'Admin PIN updated',
    pinInvalidLength: 'Please enter exactly 4 digits',
    pinCurrentWrong: 'Current PIN is incorrect',
    dataToolsTitle: 'Data Backup',
    dataToolsDesc:
      'The core February–November 2026 records are permanently integrated into the app and cannot be deleted. You can export a JSON backup anytime.',
    exportJsonBtn: 'Export JSON Backup',
    adminRequiredNote: 'Unlock Admin Mode to access this action',
    // Google Auth & Admin Whitelist
    signInGoogle: 'Sign in with Google',
    signInGoogleShort: 'Sign in',
    signOut: 'Sign Out',
    adminBadge: 'Admin',
    viewOnlyNotAdmin: 'View-Only (Not Admin)',
    googleAuthWelcomeAdmin: (name: string) => `Signed in as ${name} — Admin Mode unlocked`,
    googleAuthClaimedAdmin: (email: string) => `Claimed ${email} as primary Admin`,
    googleAuthNotAdmin: 'Signed in as View-Only (email not on Admin whitelist)',
    googleAuthSignedOut: 'Signed out of Google',
    googleAuthPopupBlocked: 'Google sign-in popup was blocked — use the 4-digit PIN fallback',
    googleAuthUnavailable: 'Firebase is not connected — configure in Settings or use PIN',
    googleAuthError: (msg: string) => `Google sign-in failed: ${msg}`,
    adminEmailsTitle: 'Authorized Admin Email(s)',
    adminEmailsDesc:
      'Separate multiple emails with commas or new lines. Signing in with any listed Google account automatically unlocks Admin Mode.',
    adminEmailsPlaceholder: 'pan@gmail.com, co-admin@gmail.com',
    saveAdminEmails: 'Save Admin Emails',
    adminEmailsSavedToast: 'Authorized admin emails saved',
    adminEmailsInvalid: 'Please enter valid email address(es)',
    signedInAs: 'Signed in as',
    authHelpTitle: 'Google Sign-In could not complete',
    authUnauthorizedDomainHelp: (domain: string) =>
      `The domain "${domain}" is not authorized in Firebase yet. Go to Firebase Console → Authentication → Settings → Authorized domains and add it.`,
    authProviderDisabledHelp:
      'Google Sign-In is not enabled in Firebase yet. Go to Firebase Console → Authentication → Sign-in method and enable Google.',
    authPopupBlockedHelp:
      'The browser or preview iframe blocked the Google popup. Open the app in a new tab or use the 4-digit PIN fallback.',
    copyDomain: 'Copy Domain',
    domainCopied: 'Domain copied',
    openFirebaseConsole: 'Open Firebase Console',
    openInNewTab: 'Open in New Tab',
    usePinFallback: 'Use PIN Instead',
    // Roommate Management
    editRoommates: 'Edit Roommates',
    roommateManagerTitle: 'Roommate Management',
    roommateManagerSubtitle:
      'Edit names, default rent, utility-splitting rules, and active roommates for this month.',
    splitsUtilitiesTag: 'Splits utilities',
    activeInMonth: (monthLabel: string) => `Active in ${monthLabel}`,
    addRoommateTitle: 'Add New Roommate',
    labelTH: 'Thai Name',
    labelEN: 'English Name',
    defaultRentLabel: 'Default Fixed Rent (฿)',
    splitsUtilitiesLabel: 'Splits Water, Electricity & Internet',
    alsoActivateInMonth: (monthLabel: string) => `Also activate in ${monthLabel}`,
    addRoommateBtn: 'Add Roommate',
    editBtn: 'Edit',
    removeFromMonth: 'Remove from month',
    removeFromRoster: 'Remove from roster',
    removeFromRosterConfirm: 'Remove from roster? (Past monthly records stay intact)',
    roommateAddedToast: (name: string) => `Added ${name}`,
    roommateUpdatedToast: (name: string) => `Updated ${name}`,
    roommateRemovedToast: (name: string) => `Removed ${name} from roster`,
    roommateToggledOnToast: (name: string) => `Added ${name} to this month & updated splits`,
    roommateToggledOffToast: (name: string) => `Removed ${name} from this month & updated splits`,
    roommateNameRequired: 'Please enter both Thai and English names',
    roommateDuplicateError: 'A roommate with this name already exists',
    selectMembersForMonth: 'Active roommates for this month',
    syncRentToCurrentMonth: (monthLabel: string) => `Also update rent in ${monthLabel}`,
    roommateRosterSummary: (total: number, active: number) =>
      `${total} roommates in roster · ${active} active this month`,
    // Due Dates & Reminders
    dueDateLabel: 'Due Date',
    noDueDate: 'No due date',
    overdueBy: (days: number) => `Overdue by ${days}d`,
    dueToday: 'Due Today',
    dueInDays: (days: number) => `Due in ${days}d`,
    dueOnDate: (formatted: string) => `Due ${formatted}`,
    remindersTitle: 'Payment Reminders',
    remindersEmpty: 'All tracked bills and roommate payments are on track.',
    remindersOverdueSection: 'Overdue',
    remindersDueSoonSection: 'Due Within 3 Days',
    remindersUpcomingSection: 'Upcoming',
    remindersOutgoingTag: 'Outgoing',
    remindersRoommateTag: 'Collection',
    alertBannerOverdueAndSoon: (overdue: number, soon: number) =>
      `${overdue} overdue and ${soon} due within 3 days`,
    alertBannerOverdueOnly: (overdue: number) =>
      `${overdue} unpaid ${overdue === 1 ? 'payment is' : 'payments are'} past due`,
    alertBannerSoonOnly: (soon: number) =>
      `${soon} unpaid ${soon === 1 ? 'payment is' : 'payments are'} due within 3 days`,
    viewReminders: 'View All',
    dismiss: 'Dismiss',
    addCalendarReminder: 'Add Reminder (.ics)',
    addMonthCalendarReminder: 'Add Month Reminder (.ics)',
    monthCalendarAddedToast: (monthLabel: string, dueFormatted: string) =>
      `Downloaded ${monthLabel} calendar reminder (.ics) for due date ${dueFormatted}`,
    calendarAddedToast: (name: string) =>
      `Downloaded .ics reminder for ${name} (9:00 AM, 2 days before due date)`,
    browserRemindersTitle: 'Browser Reminders',
    browserRemindersDesc:
      'Show a local browser notification on load when unpaid bills enter your reminder window (max once per day per item).',
    enableBrowserReminders: 'Enable Browser Reminders',
    disableBrowserReminders: 'Disable Browser Reminders',
    browserRemindersEnabled: 'Browser reminders active',
    browserRemindersUnsupported: 'Browser notifications are not supported here',
    browserRemindersDenied: 'Notification permission denied — allow it in browser settings',
    reminderLeadTimeLabel: 'Notify before due date',
    leadDaysOption: (days: number) => `${days}d`,
    dueDateDefaultsTitle: 'Default Due Dates (Day of Month)',
    dueDateDefaultsDesc:
      'Set default day-of-month for roommates and next-month day for outgoing bills (default: 5th of next month) so newly created months auto-populate due dates.',
    roommateDefaultDayLabel: 'Roommates Due Day — Billing Month (1–31)',
    outgoingDefaultDaysLabel: 'Outgoing Bills Due Day — Next Month (1–31)',
    saveDueDefaultsBtn: 'Save Defaults',
    applyDefaultsCurrentMonth: 'Apply to Current Month',
    applyDefaultsAllMonths: 'Apply to All Months',
    setAllOutgoingFifthNextMonth: 'Set All to 5th of Next Month',
    setAllOutgoingFifthToast: (monthLabel: string, dateFormatted: string) =>
      `Set all outgoing bills for ${monthLabel} to ${dateFormatted}`,
    dueDefaultsSavedToast: 'Default due dates saved',
    dueDefaultsAppliedCurrentToast: (monthLabel: string) =>
      `Applied default due dates to ${monthLabel}`,
    dueDefaultsAppliedAllToast: 'Applied default due dates to all months',
    previewDueDates: (roommateDate: string, outgoingDate: string) =>
      `Roommates due ${roommateDate} · Outgoing due ${outgoingDate}`,
    // Grouped Reminders, Filters, Quick Mark Paid & Color Picker
    remindersSectionRoommates: 'Roommate Collections',
    remindersSectionBills: 'Outgoing Bills',
    filterAll: 'All',
    filterRoommates: 'Roommates',
    filterBills: 'Bills',
    filterOverdueOnly: 'Overdue Only',
    remindersFilteredEmpty: 'No items match this filter.',
    quickMarkPaid: 'Mark Paid',
    quickMarkedPaidToast: (name: string, monthLabel: string) =>
      `Marked paid: ${name} (${monthLabel})`,
    roommateColorLabel: 'Accent Color',
    // Mobile/Tablet Segmented Switcher & Compact Controls
    tabOverview: 'Overview',
    tabRoommates: 'Roommates',
    tabBills: 'Bills',
    whoStillOwesTitle: 'Still Owed This Month',
    allRoommatesSettled: 'All roommates are settled for this month.',
    outgoingStatusLabel: 'Outgoing Bills Status',
    viewAllRoommates: 'Open Roommates',
    viewAllBills: 'Open Bills',
    compactItemsBtn: 'Compact',
    expandItemsBtn: 'Expand Items',
    compactHiddenSummary: (paidCount: number, zeroCount: number) => {
      const parts: string[] = [];
      if (paidCount > 0) parts.push(`${paidCount} paid`);
      if (zeroCount > 0) parts.push(`${zeroCount} zero-baht`);
      return parts.join(' · ');
    },
    compactAllSettledSummary: (count: number) => `All ${count} items paid`,
    showDetails: 'Show all',
    hideDetails: 'Collapse',
  },
};

export function buildLineSummaryMessage(
  month: MonthRecord,
  memberId: string,
  member: MemberRecord,
  lang: Language,
  roommates?: RoommateProfile[]
): string {
  const t = COPY[lang];
  const displayName = getMemberDisplayName(memberId, lang, roommates);
  const monthLabel = getMonthLabel(month, lang);
  const summary = calcMemberSummary(member);
  const dueStatus = evaluateDueStatus(member.dueDate, summary.status === 'paid');
  const formattedDue = formatShortDueDate(member.dueDate, lang, true);

  const check = (isPaid: boolean) => (isPaid ? '✅' : '⬜');
  const lines: string[] = [];

  if (lang === 'th') {
    lines.push(`🏠 ${t.appTitle} — บิลเดือน${monthLabel}`);
    lines.push(`👤 ${displayName}`);
    if (formattedDue) {
      let dueLine = `📅 วันครบกำหนด: ${formattedDue}`;
      if (dueStatus.kind === 'overdue' && dueStatus.daysDiff !== null) {
        dueLine += ` (⚠️ เกินกำหนด ${Math.abs(dueStatus.daysDiff)} วัน)`;
      } else if (dueStatus.kind === 'due_soon' && dueStatus.daysDiff !== null) {
        dueLine +=
          dueStatus.daysDiff === 0
            ? ' (⏰ ครบกำหนดวันนี้)'
            : ` (⏰ ครบกำหนดใน ${dueStatus.daysDiff} วัน)`;
      }
      lines.push(dueLine);
    }
    lines.push(`────────────────`);
    if (member.rent > 0) {
      lines.push(`${check(member.paid.rent)} ค่าเช่าห้อง: ${formatBaht(member.rent)}`);
    }
    if (member.water > 0) {
      lines.push(`${check(member.paid.water)} ค่าน้ำ: ${formatBaht(member.water)}`);
    }
    if (member.electricity > 0) {
      lines.push(`${check(member.paid.electricity)} ค่าไฟ: ${formatBaht(member.electricity)}`);
    }
    if (member.internet > 0) {
      lines.push(`${check(member.paid.internet)} ค่าเน็ต: ${formatBaht(member.internet)}`);
    }
    if (member.offering > 0) {
      lines.push(`➖ หักเงินถวาย: -${formatBaht(member.offering)}`);
    }
    lines.push(`────────────────`);
    lines.push(`💰 ยอดสุทธิทั้งหมด: ${formatBaht(summary.netTotal)}`);
    if (summary.status === 'paid') {
      lines.push(`สถานะ: จ่ายครบแล้ว ขอบคุณครับ 🙏`);
    } else if (summary.status === 'partial') {
      lines.push(`ชำระแล้ว: ${formatBaht(summary.collected)}`);
      lines.push(`📌 ยอดค้างโอน: ${formatBaht(summary.pending)}`);
    } else {
      lines.push(`📌 ยอดที่ต้องโอน: ${formatBaht(summary.pending)}`);
    }
  } else {
    lines.push(`🏠 ${t.appTitle} — ${monthLabel} Bill`);
    lines.push(`👤 ${displayName}`);
    if (formattedDue) {
      let dueLine = `📅 Due Date: ${formattedDue}`;
      if (dueStatus.kind === 'overdue' && dueStatus.daysDiff !== null) {
        dueLine += ` (⚠️ Overdue by ${Math.abs(dueStatus.daysDiff)}d)`;
      } else if (dueStatus.kind === 'due_soon' && dueStatus.daysDiff !== null) {
        dueLine +=
          dueStatus.daysDiff === 0
            ? ' (⏰ Due Today)'
            : ` (⏰ Due in ${dueStatus.daysDiff}d)`;
      }
      lines.push(dueLine);
    }
    lines.push(`────────────────`);
    if (member.rent > 0) {
      lines.push(`${check(member.paid.rent)} Rent: ${formatBaht(member.rent)}`);
    }
    if (member.water > 0) {
      lines.push(`${check(member.paid.water)} Water: ${formatBaht(member.water)}`);
    }
    if (member.electricity > 0) {
      lines.push(`${check(member.paid.electricity)} Electricity: ${formatBaht(member.electricity)}`);
    }
    if (member.internet > 0) {
      lines.push(`${check(member.paid.internet)} Internet: ${formatBaht(member.internet)}`);
    }
    if (member.offering > 0) {
      lines.push(`➖ Offering Deduction: -${formatBaht(member.offering)}`);
    }
    lines.push(`────────────────`);
    lines.push(`💰 Net Total: ${formatBaht(summary.netTotal)}`);
    if (summary.status === 'paid') {
      lines.push(`Status: Fully Paid — Thank you!`);
    } else if (summary.status === 'partial') {
      lines.push(`Paid so far: ${formatBaht(summary.collected)}`);
      lines.push(`📌 Remaining Due: ${formatBaht(summary.pending)}`);
    } else {
      lines.push(`📌 Amount Due: ${formatBaht(summary.pending)}`);
    }
  }

  return lines.join('\n');
}

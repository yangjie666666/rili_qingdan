const WEEKDAY_LABELS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

export function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getTodayKey(): string {
  const today = new Date();
  return toDateKey(today.getFullYear(), today.getMonth() + 1, today.getDate());
}

export const TODAY_KEY = getTodayKey();

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const [year, month, day] = dateKey.split("-").map(Number);
  return { year, month, day };
}

export function dateFromKey(dateKey: string): Date {
  const { year, month, day } = parseDateKey(dateKey);
  return new Date(year, month - 1, day);
}

export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function displayDate(dateKey: string): string {
  const { month, day } = parseDateKey(dateKey);
  return `${month} 月 ${day} 日`;
}

export function fullDisplayDate(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  return `${year} 年 ${month} 月 ${day} 日`;
}

export function weekdayLabel(dateKey: string): string {
  return WEEKDAY_LABELS[dateFromKey(dateKey).getDay()];
}

export function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

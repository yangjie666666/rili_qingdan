import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import type { Task } from "../types/domain";
import { isTauriRuntime } from "./windowService";

export type NotificationPermissionState = "unsupported" | "granted" | "denied" | "prompt";

export interface DueReminder {
  task: Task;
  dateKey: string;
  dueAt: Date;
  missed: boolean;
}

export interface ReminderNotifyResult {
  notified: boolean;
  permission: NotificationPermissionState;
  missedCount: number;
}

const CHECK_WINDOW_MS = 24 * 60 * 60 * 1000;
const MISSED_GRACE_MS = 60 * 1000;

export async function notifyDueReminders(reminders: DueReminder[]): Promise<ReminderNotifyResult> {
  const fallback = { notified: false, permission: "unsupported" as NotificationPermissionState, missedCount: 0 };
  if (!isTauriRuntime() || reminders.length === 0) {
    return fallback;
  }

  const permission = await ensureNotificationPermission();
  if (permission !== "granted") {
    return { notified: false, permission, missedCount: reminders.filter((reminder) => reminder.missed).length };
  }

  const missedCount = reminders.filter((reminder) => reminder.missed).length;
  if (reminders.length === 1) {
    const reminder = reminders[0];
    sendNotification({
      title: reminder.missed ? "错过提醒补发" : "待办提醒",
      body: reminder.task.title,
    });
    return { notified: true, permission, missedCount };
  }

  const preview = reminders
    .slice(0, 3)
    .map((reminder) => `- ${reminder.task.title}`)
    .join("\n");
  const suffix = reminders.length > 3 ? `\n还有 ${reminders.length - 3} 条` : "";

  sendNotification({
    title: missedCount ? `你有 ${missedCount} 条错过提醒` : `你有 ${reminders.length} 条待办提醒`,
    body: `${preview}${suffix}`,
  });

  return { notified: true, permission, missedCount };
}

export function collectDueReminders(tasksByDate: Record<string, Task[]>, now = new Date()): DueReminder[] {
  const nowTime = now.getTime();
  const oldestAccepted = nowTime - CHECK_WINDOW_MS;
  const reminders: DueReminder[] = [];

  for (const [dateKey, tasks] of Object.entries(tasksByDate)) {
    for (const task of tasks) {
      if (!task.reminderAt || task.remindedAt || task.done) continue;

      const dueAt = parseReminderAt(task.reminderAt);
      if (!dueAt) continue;

      const dueTime = dueAt.getTime();
      if (dueTime <= nowTime && dueTime >= oldestAccepted) {
        reminders.push({ task, dateKey, dueAt, missed: nowTime - dueTime > MISSED_GRACE_MS });
      }
    }
  }

  return reminders.sort((first, second) => first.dueAt.getTime() - second.dueAt.getTime());
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  if (!isTauriRuntime()) {
    return "unsupported";
  }

  const granted = await isPermissionGranted();
  return granted ? "granted" : "prompt";
}

function parseReminderAt(reminderAt: string): Date | null {
  const date = new Date(reminderAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function ensureNotificationPermission(): Promise<NotificationPermissionState> {
  let granted = await isPermissionGranted();
  if (granted) {
    return "granted";
  }

  const permission = await requestPermission();
  return permission === "granted" ? "granted" : "denied";
}

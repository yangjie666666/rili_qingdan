import { invoke } from "@tauri-apps/api/core";
import type { Task } from "../types/domain";
import { isTauriRuntime } from "./windowService";

export interface LocalSetting {
  key: string;
  value: string;
}

export interface LocalAppData {
  tasks: Task[];
  notes: Array<{ date: string; content: string }>;
  settings: LocalSetting[];
}

export interface DataFileResult {
  path: string;
}

export async function loadLocalAppData(): Promise<LocalAppData | null> {
  if (!isTauriRuntime()) {
    return null;
  }

  return invoke<LocalAppData>("load_app_data");
}

export async function saveTasksForDate(date: string, tasks: Task[]): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await invoke("save_tasks_for_date", { date, tasks });
}

export async function saveNote(date: string, content: string): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await invoke("save_note", { date, content });
}

export async function saveSetting(key: string, value: unknown): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await invoke("save_setting", { key, value: JSON.stringify(value) });
}

export async function exportAppData(): Promise<DataFileResult | null> {
  if (!isTauriRuntime()) {
    return null;
  }

  return invoke<DataFileResult>("export_app_data");
}

export async function createDataBackup(): Promise<DataFileResult | null> {
  if (!isTauriRuntime()) {
    return null;
  }

  return invoke<DataFileResult>("create_data_backup");
}

export async function getDataLocation(): Promise<DataFileResult | null> {
  if (!isTauriRuntime()) {
    return null;
  }

  return invoke<DataFileResult>("get_data_location");
}

export function groupTasksByDate(tasks: Task[]): Record<string, Task[]> {
  return tasks.reduce<Record<string, Task[]>>((result, task) => {
    result[task.date] = [...(result[task.date] ?? []), task];
    return result;
  }, {});
}

export function groupNotesByDate(notes: Array<{ date: string; content: string }>): Record<string, string> {
  return notes.reduce<Record<string, string>>((result, note) => {
    result[note.date] = note.content;
    return result;
  }, {});
}

export function parseSettings(settings: LocalSetting[]): Record<string, unknown> {
  return settings.reduce<Record<string, unknown>>((result, setting) => {
    try {
      result[setting.key] = JSON.parse(setting.value);
    } catch {
      result[setting.key] = setting.value;
    }
    return result;
  }, {});
}

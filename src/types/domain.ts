export interface CalendarDay {
  dateKey: string;
  year: number;
  month: number;
  day: number;
  lunar: string;
  muted?: boolean;
  today?: boolean;
  holiday?: string;
  event?: boolean;
}

export interface Task {
  id: string;
  date: string;
  title: string;
  time: string;
  reminderAt?: string;
  remindedAt?: string;
  done: boolean;
  repeat?: string;
}

export interface Note {
  date: string;
  content: string;
}

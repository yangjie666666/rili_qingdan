import type { Task } from "../types/domain";

export function getTaskStats(tasks: Task[]) {
  const doneCount = tasks.filter((task) => task.done).length;
  const openCount = tasks.length - doneCount;
  const percent = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const reminders = tasks
    .filter((task) => !task.done && (Boolean(task.reminderAt) || /^\d{2}:\d{2}$/.test(task.time)))
    .sort((left, right) => {
      const leftTime = left.reminderAt ?? left.time;
      const rightTime = right.reminderAt ?? right.time;
      return leftTime.localeCompare(rightTime);
    });

  return { doneCount, openCount, percent, reminders };
}

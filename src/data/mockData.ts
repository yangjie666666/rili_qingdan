import { TODAY_KEY, monthKey, toDateKey } from "../services/date";
import type { CalendarDay, Task } from "../types/domain";

const lunarByDate: Record<string, { lunar: string; holiday?: string; event?: boolean }> = {
  "2026-05-01": { lunar: "劳动节", holiday: "休", event: true },
  "2026-05-02": { lunar: "十六", holiday: "休" },
  "2026-05-03": { lunar: "十七", holiday: "休" },
  "2026-05-04": { lunar: "青年节", holiday: "休" },
  "2026-05-05": { lunar: "立夏", holiday: "休" },
  "2026-05-06": { lunar: "二十", event: true },
  "2026-05-07": { lunar: "廿一" },
  "2026-05-08": { lunar: "廿二", event: true },
  "2026-05-09": { lunar: "廿三" },
  "2026-05-10": { lunar: "母亲节", holiday: "节" },
  "2026-05-11": { lunar: "廿五" },
  "2026-05-12": { lunar: "廿六" },
  "2026-05-13": { lunar: "廿七" },
  "2026-05-14": { lunar: "廿八" },
  "2026-05-15": { lunar: "廿九", event: true },
  "2026-05-16": { lunar: "三十" },
  "2026-05-17": { lunar: "四月" },
  "2026-05-18": { lunar: "初二" },
  "2026-05-19": { lunar: "初三" },
  "2026-05-20": { lunar: "初四" },
  "2026-05-21": { lunar: "小满", holiday: "节气" },
  "2026-05-22": { lunar: "初六" },
  "2026-05-23": { lunar: "初七" },
  "2026-05-24": { lunar: "初八" },
  "2026-05-25": { lunar: "初九" },
  "2026-05-26": { lunar: "初十" },
  "2026-05-27": { lunar: "十一" },
  "2026-05-28": { lunar: "十二" },
  "2026-05-29": { lunar: "十三" },
  "2026-05-30": { lunar: "十四" },
  "2026-05-31": { lunar: "十五" },
};

const fallbackLunar = ["初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十"];

export function getCalendarDays(monthDate: Date): CalendarDay[] {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth() + 1;
  const firstDay = new Date(year, month - 1, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const startDate = new Date(year, month - 1, 1 - startOffset);
  const cells: CalendarDay[] = [];

  for (let index = 0; index < 42; index += 1) {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + index);

    const cellYear = date.getFullYear();
    const cellMonth = date.getMonth() + 1;
    const day = date.getDate();
    const dateKey = toDateKey(cellYear, cellMonth, day);
    const meta = lunarByDate[dateKey];

    cells.push({
      dateKey,
      year: cellYear,
      month: cellMonth,
      day,
      lunar: meta?.lunar ?? fallbackLunar[(day - 1) % fallbackLunar.length],
      muted: monthKey(date) !== monthKey(monthDate),
      today: dateKey === TODAY_KEY,
      holiday: meta?.holiday,
      event: meta?.event,
    });
  }

  return cells;
}

export const initialTasks: Record<string, Task[]> = {
  "2026-05-01": [
    { id: "task-1-1", date: "2026-05-01", title: "假期安排确认", time: "09:30", done: false },
  ],
  "2026-05-06": [
    { id: "task-6-1", date: "2026-05-06", title: "评审 V10 高保真原型", time: "15:30", done: false },
    { id: "task-6-2", date: "2026-05-06", title: "确定 Tauri 工程初始化计划", time: "17:00", done: false },
    { id: "task-6-3", date: "2026-05-06", title: "冻结 V0 功能边界", time: "完成", done: true },
  ],
  "2026-05-08": [
    { id: "task-8-1", date: "2026-05-08", title: "整理用户反馈收集边界", time: "14:00", done: false },
  ],
  "2026-05-15": [
    { id: "task-15-1", date: "2026-05-15", title: "补充提醒可靠性方案", time: "16:00", done: false },
  ],
};

export const initialNotes: Record<string, string> = {
  "2026-05-06": `随手记今天的临时信息：
1. 原型反馈要收敛到交互细节。
2. 右侧只看摘要，不重复编辑清单。
3. 不在界面里暴露技术实现。`,
  "2026-05-08": `调研反馈：
1. 提醒入口需要轻量。
2. 清单编辑要能快速关闭。`,
};

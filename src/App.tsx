import {
  Bell,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Pin,
  Plus,
  Repeat2,
  Save,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { CSSProperties, FormEvent, PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { getCalendarDays, initialNotes, initialTasks } from "./data/mockData";
import {
  addMonths,
  dateFromKey,
  displayDate,
  fullDisplayDate,
  monthKey,
  parseDateKey,
  TODAY_KEY,
  toDateKey,
  weekdayLabel,
} from "./services/date";
import {
  createDataBackup,
  exportAppData,
  getDataLocation,
  groupNotesByDate,
  groupTasksByDate,
  loadLocalAppData,
  parseSettings,
  saveNote,
  saveSetting,
  saveTasksForDate,
} from "./services/localStorageService";
import {
  collectDueReminders,
  getNotificationPermissionState,
  notifyDueReminders,
  type DueReminder,
  type NotificationPermissionState,
} from "./services/reminderScheduler";
import { getTaskStats } from "./services/taskStats";
import {
  getInteractionMode,
  getDesktopResidentMode,
  getWindowPinned,
  isTauriRuntime,
  prepareWidgetWindow,
  QUICK_ADD_SHORTCUT,
  registerWindowShortcuts,
  restoreSafeMode,
  setInteractionMode,
  setDesktopResidentMode,
  setWidgetWindowExpanded,
  setWindowPinned,
  startWindowDrag,
  subscribeInteractionMode,
  subscribeQuickAdd,
  TOGGLE_INTERACTION_SHORTCUT,
} from "./services/windowService";
import type { CalendarDay, Task } from "./types/domain";

type OptionPanel = "reminder" | "repeat" | null;
type TopPanel = "notices" | "settings" | null;
type VisualMode = "standard" | "quiet" | "minimal";
type ThemeName = "glass" | "paper" | "night";

const THEME_OPTIONS: Array<{ id: ThemeName; label: string }> = [
  { id: "glass", label: "桌面玻璃" },
  { id: "paper", label: "纸感日程" },
  { id: "night", label: "夜间沉静" },
];

const TODAY_DATE = dateFromKey(TODAY_KEY);
const TODAY_MONTH = new Date(TODAY_DATE.getFullYear(), TODAY_DATE.getMonth(), 1);

export function App() {
  const [currentMonth, setCurrentMonth] = useState(TODAY_MONTH);
  const [selectedDateKey, setSelectedDateKey] = useState(TODAY_KEY);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isMonthExpanded, setIsMonthExpanded] = useState(false);
  const [tasksByDate, setTasksByDate] = useState<Record<string, Task[]>>({});
  const [notesByDate, setNotesByDate] = useState<Record<string, string>>({});
  const [noteFoot, setNoteFoot] = useState("刚刚保存");
  const [opacity, setOpacity] = useState(72);
  const [theme, setTheme] = useState<ThemeName>("glass");
  const [visualMode, setVisualMode] = useState<VisualMode>("standard");
  const [toast, setToast] = useState("");
  const [isToastVisible, setIsToastVisible] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermissionState>("prompt");
  const [reminderStatus, setReminderStatus] = useState("提醒调度运行中");
  const [dataLocation, setDataLocation] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isDesktopResident, setIsDesktopResident] = useState(true);
  const [isInteractiveMode, setIsInteractiveMode] = useState(true);
  const [autoStart, setAutoStart] = useState(true);
  const [closeToTray, setCloseToTray] = useState(true);
  const [optionPanel, setOptionPanel] = useState<OptionPanel>(null);
  const [topPanel, setTopPanel] = useState<TopPanel>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [reminderDate, setReminderDate] = useState(selectedDateKey);
  const [reminderTime, setReminderTime] = useState("09:00");
  const [reminderPickerMonth, setReminderPickerMonth] = useState(dateFromKey(selectedDateKey));
  const [isReminderCalendarOpen, setIsReminderCalendarOpen] = useState(false);
  const toastTimer = useRef<number>();
  const noteTimer = useRef<number>();
  const reminderCheckRef = useRef(false);
  const permissionWarnedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const calendarDays = useMemo(() => getCalendarDays(currentMonth), [currentMonth]);
  const todayMeta = useMemo(() => getCalendarDays(TODAY_MONTH).find((day) => day.dateKey === TODAY_KEY), []);
  const selectedMonthDays = useMemo(() => getCalendarDays(dateFromKey(selectedDateKey)), [selectedDateKey]);
  const reminderCalendarDays = useMemo(() => getCalendarDays(reminderPickerMonth), [reminderPickerMonth]);
  const visibleCalendarDays = useMemo(() => {
    if (isMonthExpanded) return calendarDays;
    const selectedIndex = calendarDays.findIndex((day) => day.dateKey === selectedDateKey);
    const activeIndex = selectedIndex >= 0 ? selectedIndex : calendarDays.findIndex((day) => day.dateKey === TODAY_KEY);
    const weekStart = Math.max(Math.floor(Math.max(activeIndex, 0) / 7) * 7, 0);
    return calendarDays.slice(weekStart, weekStart + 7);
  }, [calendarDays, isMonthExpanded, selectedDateKey]);
  const selectedMeta = selectedMonthDays.find((day) => day.dateKey === selectedDateKey);
  const tasks = tasksByDate[selectedDateKey] ?? [];
  const note = notesByDate[selectedDateKey] ?? "";
  const stats = useMemo(() => getTaskStats(tasks), [tasks]);
  const focusTasks = useMemo(() => {
    const openTasks = tasks.filter((task) => !task.done);
    const doneTasks = tasks.filter((task) => task.done);
    return [...openTasks, ...doneTasks].slice(0, 2);
  }, [tasks]);
  const primaryTask = focusTasks[0];
  const activeTask = tasks.find((task) => task.id === activeTaskId) ?? primaryTask;
  const nextReminder = stats.reminders[0];
  const monthTitle = `${currentMonth.getFullYear()} 年 ${currentMonth.getMonth() + 1} 月`;
  const todayTasks = tasksByDate[TODAY_KEY] ?? [];
  const todayReminders = getTaskStats(todayTasks).reminders;

  useEffect(() => {
    document.documentElement.classList.toggle("tauri-runtime", isTauriRuntime());
    loadLocalAppData()
      .then((data) => {
        if (!data) {
          setTasksByDate(initialTasks);
          setNotesByDate(initialNotes);
          return;
        }

        setTasksByDate(groupTasksByDate(data.tasks));
        setNotesByDate(groupNotesByDate(data.notes));
        const settings = parseSettings(data.settings);

        if (typeof settings["window.opacity"] === "number") {
          setOpacity(settings["window.opacity"]);
        }
        if (settings["ui.theme"] === "glass" || settings["ui.theme"] === "paper" || settings["ui.theme"] === "night") {
          setTheme(settings["ui.theme"]);
        }
        if (settings["ui.visual_mode"] === "standard" || settings["ui.visual_mode"] === "quiet" || settings["ui.visual_mode"] === "minimal") {
          setVisualMode(settings["ui.visual_mode"]);
        }
        if (typeof settings["app.autostart"] === "boolean") {
          setAutoStart(settings["app.autostart"]);
        }
        if (typeof settings["window.close_to_tray"] === "boolean") {
          setCloseToTray(settings["window.close_to_tray"]);
        }
        if (typeof settings["window.desktop_resident"] === "boolean") {
          setIsDesktopResident(settings["window.desktop_resident"]);
          void setDesktopResidentMode(settings["window.desktop_resident"]).catch(() => undefined);
        }
      })
      .catch((error) => {
        showToast(`本地数据加载失败：${getErrorMessage(error)}`);
      });

    restoreSafeMode().catch(() => undefined);

    prepareWidgetWindow().catch(() => {
      showToast("窗口尺寸恢复失败，可手动调整到小组件大小");
    });

    getWindowPinned()
      .then(setIsPinned)
      .catch(() => undefined);

    getDesktopResidentMode()
      .then(setIsDesktopResident)
      .catch(() => undefined);

    getInteractionMode()
      .then(setIsInteractiveMode)
      .catch(() => undefined);

    getNotificationPermissionState()
      .then(setNotificationPermission)
      .catch(() => {
        setNotificationPermission("unsupported");
        setReminderStatus("通知权限检查失败");
      });

    getDataLocation()
      .then((result) => {
        if (result?.path) setDataLocation(result.path);
      })
      .catch(() => undefined);

  }, []);

  useEffect(() => {
    async function checkReminders() {
      if (reminderCheckRef.current) return;
      const dueReminders = collectDueReminders(tasksByDate);
      if (!dueReminders.length) return;

      reminderCheckRef.current = true;
      try {
        const result = await notifyDueReminders(dueReminders);
        setNotificationPermission(result.permission);
        if (result.notified) {
          markRemindersDelivered(dueReminders);
          const message = result.missedCount
            ? `已补发 ${result.missedCount} 条错过提醒`
            : dueReminders.length === 1 ? "已发送 1 条待办提醒" : `已发送 ${dueReminders.length} 条待办提醒`;
          setReminderStatus(message);
          showToast(message);
        } else if (result.permission !== "granted") {
          setReminderStatus("通知权限未开启，提醒无法弹出");
          if (!permissionWarnedRef.current) {
            permissionWarnedRef.current = true;
            showToast("通知权限未开启，请在系统通知设置中允许日历清单");
          }
        }
      } catch (error) {
        const message = `提醒发送失败：${getErrorMessage(error)}`;
        setReminderStatus(message);
        showToast(message);
      } finally {
        reminderCheckRef.current = false;
      }
    }

    void checkReminders();
    const timer = window.setInterval(() => {
      void checkReminders();
    }, 30_000);

    return () => window.clearInterval(timer);
  }, [tasksByDate]);

  useEffect(() => {
    let cleanupMode: () => void = () => undefined;
    let cleanupQuickAdd: () => void = () => undefined;
    let cleanupShortcuts: () => Promise<void> = async () => undefined;

    subscribeInteractionMode((interactive) => {
      setIsInteractiveMode(interactive);
      showToast(interactive ? "交互模式已开启" : `安全只看模式已开启，可点小眼睛或按 ${TOGGLE_INTERACTION_SHORTCUT} 恢复`);
    }).then((cleanup) => {
      cleanupMode = cleanup;
    });

    subscribeQuickAdd(() => {
      setIsInteractiveMode(true);
      openQuickAddEditor(TODAY_KEY);
      showToast("快速添加已打开");
    }).then((cleanup) => {
      cleanupQuickAdd = cleanup;
    });

    registerWindowShortcuts({
      onToggleInteraction: (interactive) => {
        setIsInteractiveMode(interactive);
        showToast(interactive ? "交互模式已开启" : `安全只看模式已开启，可点小眼睛或按 ${TOGGLE_INTERACTION_SHORTCUT} 恢复`);
      },
      onQuickAdd: () => {
        setIsInteractiveMode(true);
        openQuickAddEditor(TODAY_KEY);
        showToast("快速添加已打开");
      },
    }).then((cleanup) => {
      cleanupShortcuts = cleanup;
    }).catch(() => {
      showToast("全局快捷键注册失败，可先使用设置面板切换模式");
    });

    return () => {
      cleanupMode();
      cleanupQuickAdd();
      void cleanupShortcuts();
    };
  }, []);

  useEffect(() => {
    if (optionPanel !== "reminder") return;

    const reminder = getReminderParts(activeTask, selectedDateKey);
    setReminderDate(reminder.date);
    setReminderTime(reminder.time);
    setReminderPickerMonth(dateFromKey(reminder.date));
    setIsReminderCalendarOpen(false);
  }, [optionPanel, activeTask?.id, activeTask?.reminderAt, activeTask?.time, selectedDateKey]);

  useEffect(() => {
    setWidgetWindowExpanded(isMonthExpanded).catch(() => undefined);
  }, [isMonthExpanded]);

  function showToast(message: string) {
    setToast(message);
    setIsToastVisible(true);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setIsToastVisible(false), message.length > 36 ? 5200 : 1600);
  }

  function updateTasks(dateKey: string, updater: (items: Task[]) => Task[]) {
    const nextItems = updater(tasksByDate[dateKey] ?? []);
    setTasksByDate((current) => ({
      ...current,
      [dateKey]: nextItems,
    }));
    void saveTasksForDate(dateKey, nextItems).catch((error) => {
      showToast(`待办保存失败：${getErrorMessage(error)}`);
    });
  }

  function markRemindersDelivered(reminders: DueReminder[]) {
    const deliveredAt = new Date().toISOString();
    const idsByDate = reminders.reduce<Record<string, Set<string>>>((result, reminder) => {
      result[reminder.dateKey] ??= new Set<string>();
      result[reminder.dateKey].add(reminder.task.id);
      return result;
    }, {});

    setTasksByDate((current) => {
      const next = { ...current };
      for (const [dateKey, ids] of Object.entries(idsByDate)) {
        next[dateKey] = (current[dateKey] ?? []).map((task) =>
          ids.has(task.id) ? { ...task, remindedAt: deliveredAt } : task,
        );
        void saveTasksForDate(dateKey, next[dateKey]).catch((error) => {
          showToast(`提醒状态保存失败：${getErrorMessage(error)}`);
        });
      }
      return next;
    });
  }

  function selectDate(day: CalendarDay) {
    setSelectedDateKey(day.dateKey);
    setIsEditorOpen(true);
    setOptionPanel(null);
    setTopPanel(null);
    setEditingTaskId(null);
    setActiveTaskId(null);
    if (day.muted) {
      setCurrentMonth(new Date(day.year, day.month - 1, 1));
    }
  }

  function jumpMonth(offset: number) {
    const nextMonth = addMonths(currentMonth, offset);
    const { day } = parseDateKey(selectedDateKey);
    const lastDay = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate();
    const nextSelectedKey = toDateKey(
      nextMonth.getFullYear(),
      nextMonth.getMonth() + 1,
      Math.min(day, lastDay),
    );
    setCurrentMonth(nextMonth);
    setSelectedDateKey(nextSelectedKey);
    setIsEditorOpen(false);
    setIsMonthExpanded(true);
    setOptionPanel(null);
    setTopPanel(null);
    showToast(`${offset > 0 ? "下" : "上"}个月：${nextMonth.getFullYear()} 年 ${nextMonth.getMonth() + 1} 月`);
  }

  function goToday() {
    setCurrentMonth(TODAY_MONTH);
    setSelectedDateKey(TODAY_KEY);
    setIsEditorOpen(false);
    setOptionPanel(null);
    setTopPanel(null);
    showToast("已回到今天");
  }

  function openQuickAddEditor(targetDateKey = selectedDateKey) {
    const targetDate = dateFromKey(targetDateKey);
    setCurrentMonth(new Date(targetDate.getFullYear(), targetDate.getMonth(), 1));
    setSelectedDateKey(targetDateKey);
    setIsEditorOpen(true);
    setTopPanel(null);
    setOptionPanel(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  async function togglePinned() {
    const nextPinned = !isPinned;
    setIsPinned(nextPinned);
    try {
      const applied = await setWindowPinned(nextPinned);
      if (nextPinned && isDesktopResident) {
        setIsDesktopResident(false);
        persistSetting("window.desktop_resident", false);
        await setDesktopResidentMode(false).catch(() => undefined);
      }
      showToast(
        applied
          ? nextPinned ? "窗口已设为置顶" : "已取消置顶"
          : nextPinned ? "预览态已切换置顶显示" : "预览态已取消置顶显示",
      );
    } catch {
      setIsPinned(!nextPinned);
      showToast("置顶设置失败，请在桌面应用窗口中重试");
    }
  }

  async function updateDesktopResident(nextDesktopResident: boolean) {
    setIsDesktopResident(nextDesktopResident);
    persistSetting("window.desktop_resident", nextDesktopResident);

    if (nextDesktopResident && isPinned) {
      setIsPinned(false);
      await setWindowPinned(false).catch(() => undefined);
    }

    try {
      const applied = await setDesktopResidentMode(nextDesktopResident);
      setIsDesktopResident(applied);
      showToast(applied ? "桌面常驻显示已开启，窗口仍可正常操作" : "已关闭桌面常驻显示");
    } catch {
      setIsDesktopResident(!nextDesktopResident);
      persistSetting("window.desktop_resident", !nextDesktopResident);
      showToast("桌面常驻显示切换失败，已保留标准窗口");
    }
  }

  async function toggleInteractionModeSetting(interactive: boolean) {
    setIsInteractiveMode(interactive);
    try {
      const applied = await setInteractionMode(interactive);
      setIsInteractiveMode(applied);
      showToast(applied ? "交互模式已开启" : `安全只看模式已开启，可点小眼睛或按 ${TOGGLE_INTERACTION_SHORTCUT} 恢复`);
    } catch {
      setIsInteractiveMode(!interactive);
      showToast("模式切换失败，请从托盘或快捷键重试");
    }
  }

  function handleWindowDrag(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("button, input, textarea, select, a")) return;
    void startWindowDrag();
  }

  function handleAddTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = inputRef.current;
    const title = input?.value.trim();
    if (!title) return;

    const task: Task = {
      id: `task-${selectedDateKey}-${Date.now()}`,
      date: selectedDateKey,
      title,
      time: "无提醒",
      done: false,
    };

    updateTasks(selectedDateKey, (items) => [task, ...items]);
    if (input) {
      input.value = "";
      requestAnimationFrame(() => input.focus());
    }
    showToast("已添加到当天清单");
  }

  function toggleTask(taskId: string) {
    updateTasks(selectedDateKey, (items) =>
      items.map((task) => (task.id === taskId ? { ...task, done: !task.done } : task)),
    );
  }

  function startEditTask(task: Task) {
    setEditingTaskId(task.id);
    setEditingTitle(task.title);
    setOptionPanel(null);
  }

  function saveTaskTitle(taskId: string) {
    const title = editingTitle.trim();
    if (!title) {
      showToast("待办标题不能为空");
      return;
    }
    updateTasks(selectedDateKey, (items) =>
      items.map((task) => (task.id === taskId ? { ...task, title } : task)),
    );
    setEditingTaskId(null);
    setEditingTitle("");
    showToast("待办已更新");
  }

  function deleteTask(taskId: string) {
    updateTasks(selectedDateKey, (items) => items.filter((task) => task.id !== taskId));
    if (editingTaskId === taskId) {
      setEditingTaskId(null);
      setEditingTitle("");
    }
    if (activeTaskId === taskId) {
      setActiveTaskId(null);
      setOptionPanel(null);
    }
    showToast("已删除待办");
  }

  function snoozeTask(task: Task, minutes: number) {
    const date = new Date(Date.now() + minutes * 60 * 1000);
    const dateKey = toDateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
    const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
    updateTasks(task.date, (items) =>
      items.map((item) =>
        item.id === task.id
          ? {
              ...item,
              time: `${formatReminderDate(dateKey)} ${time}`,
              reminderAt: `${dateKey}T${time}`,
              remindedAt: undefined,
            }
          : item,
      ),
    );
    setReminderStatus(`已稍后 ${minutes} 分钟提醒：${task.title}`);
    showToast(`已稍后 ${minutes} 分钟提醒`);
  }

  function openOptions(type: OptionPanel, taskId = activeTask?.id) {
    if (!taskId) {
      showToast("先添加一条待办，再设置提醒或重复");
      inputRef.current?.focus();
      return;
    }
    setActiveTaskId(taskId);
    setTopPanel(null);
    setOptionPanel((current) => (current === type ? null : type));
  }

  function applyReminder(time: string, reminderAt?: string) {
    if (!activeTask) return;
    updateTasks(selectedDateKey, (items) =>
      items.map((task) =>
        task.id === activeTask.id
          ? reminderAt ? { ...task, time, reminderAt, remindedAt: undefined } : { ...task, time, reminderAt: undefined, remindedAt: undefined }
          : task,
      ),
    );
    setOptionPanel(null);
    showToast(time === "无提醒" ? "已移除提醒" : `已设置提醒：${time}`);
  }

  function applyReminderPreset(preset: string) {
    if (preset === "无提醒") {
      applyReminder("无提醒");
      return;
    }

    if (preset === "10 分钟后") {
      const date = new Date(Date.now() + 10 * 60 * 1000);
      const dateKey = toDateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
      const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
      applyReminder(`${formatReminderDate(dateKey)} ${time}`, `${dateKey}T${time}`);
      return;
    }

    applyReminder(`${formatReminderDate(TODAY_KEY)} ${preset}`, `${TODAY_KEY}T${preset}`);
  }

  function applyCustomReminder() {
    if (!reminderDate || !reminderTime) {
      showToast("请选择提醒日期和时间");
      return;
    }

    if (!/^\d{2}:\d{2}$/.test(reminderTime)) {
      showToast("时间格式应为 HH:mm");
      return;
    }

    applyReminder(`${formatReminderDate(reminderDate)} ${reminderTime}`, `${reminderDate}T${reminderTime}`);
  }

  function selectReminderDate(day: CalendarDay) {
    setReminderDate(day.dateKey);
    setReminderPickerMonth(new Date(day.year, day.month - 1, 1));
    setIsReminderCalendarOpen(false);
  }

  function applyRepeat(repeat: string) {
    if (!activeTask) return;
    updateTasks(selectedDateKey, (items) =>
      items.map((task) =>
        task.id === activeTask.id ? { ...task, repeat: repeat || undefined } : task,
      ),
    );
    setOptionPanel(null);
    showToast(repeat ? `已设置重复：${repeat}` : "已取消重复");
  }

  function handleNoteInput(value: string) {
    const dateKey = selectedDateKey;
    setNotesByDate((current) => ({ ...current, [selectedDateKey]: value }));
    setNoteFoot("正在保存...");
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => {
      saveNote(dateKey, value)
        .then(() => {
          setNoteFoot(`${displayDate(dateKey)} 已保存`);
        })
        .catch((error) => {
          setNoteFoot("保存失败");
          showToast(`便签保存失败：${getErrorMessage(error)}`);
        });
    }, 380);
  }

  function toggleTopPanel(panel: TopPanel) {
    setOptionPanel(null);
    setTopPanel((current) => (current === panel ? null : panel));
  }

  function persistSetting(key: string, value: unknown) {
    void saveSetting(key, value).catch((error) => {
      showToast(`设置保存失败：${getErrorMessage(error)}`);
    });
  }

  function updateVisualMode(nextMode: VisualMode) {
    setVisualMode(nextMode);
    persistSetting("ui.visual_mode", nextMode);
  }

  function updateTheme(nextTheme: ThemeName) {
    setTheme(nextTheme);
    persistSetting("ui.theme", nextTheme);
  }

  function updateOpacity(nextOpacity: number) {
    setOpacity(nextOpacity);
    persistSetting("window.opacity", nextOpacity);
  }

  function updateAutoStart(nextAutoStart: boolean) {
    setAutoStart(nextAutoStart);
    persistSetting("app.autostart", nextAutoStart);
  }

  function updateCloseToTray(nextCloseToTray: boolean) {
    setCloseToTray(nextCloseToTray);
    persistSetting("window.close_to_tray", nextCloseToTray);
  }

  async function handleExportData() {
    try {
      const result = await exportAppData();
      showToast(result?.path ? `已导出 JSON：${result.path}` : "浏览器预览不支持导出");
    } catch (error) {
      showToast(`导出失败：${getErrorMessage(error)}`);
    }
  }

  async function handleCreateBackup() {
    try {
      const result = await createDataBackup();
      showToast(result?.path ? `已创建备份：${result.path}` : "浏览器预览不支持备份");
    } catch (error) {
      showToast(`备份失败：${getErrorMessage(error)}`);
    }
  }

  const surfaceStyle = {
    "--surface-alpha": `${opacity / 100}`,
  } as CSSProperties;

  return (
    <main
      className={`desktop theme-${theme} visual-${visualMode} ${isMonthExpanded ? "is-month-expanded" : "is-widget-view"} ${isDesktopResident ? "is-desktop-resident" : ""} ${isInteractiveMode ? "" : "is-readonly"}`}
      aria-label="日历清单桌面原型"
      style={surfaceStyle}
    >
      <header className="topbar" onPointerDown={handleWindowDrag}>
        <div className="brand">
          <span className="brand-mark"><CalendarDays size={17} /></span>
          <span>日历清单</span>
        </div>
        <div className="date-center">
          <strong>{fullDisplayDate(TODAY_KEY)}</strong>
          <span>{weekdayLabel(TODAY_KEY)} · 农历{todayMeta?.lunar ?? ""}{todayMeta?.holiday ? ` · ${todayMeta.holiday}` : ""}</span>
        </div>
        <nav className="window-tools" aria-label="窗口工具">
          <button
            className={`tool-btn mode-toggle ${isInteractiveMode ? "" : "is-on"}`}
            title={isInteractiveMode ? `切换只看模式（${TOGGLE_INTERACTION_SHORTCUT}）` : "点击恢复交互模式"}
            onClick={() => toggleInteractionModeSetting(!isInteractiveMode)}
          >
            {isInteractiveMode ? <Eye size={17} /> : <EyeOff size={17} />}
          </button>
          <button
            className={`tool-btn ${isPinned ? "is-on" : ""}`}
            title="置顶"
            onClick={togglePinned}
          >
            <Pin size={17} />
          </button>
          <button
            className={`tool-btn ${topPanel === "notices" ? "is-on" : ""}`}
            title="提醒"
            onClick={() => toggleTopPanel("notices")}
          >
            <Bell size={17} />
          </button>
          <button
            className={`tool-btn ${topPanel === "settings" ? "is-on" : ""}`}
            title="设置"
            onClick={() => toggleTopPanel("settings")}
          >
            <Settings2 size={17} />
          </button>
        </nav>
      </header>

      {topPanel ? (
        <section className="top-popover" aria-label={topPanel === "notices" ? "提醒面板" : "设置面板"}>
          <div className="popover-head">
            <strong>{topPanel === "notices" ? "今日提醒" : "窗口设置"}</strong>
            <button className="ghost-icon" title="关闭" onClick={() => setTopPanel(null)}><X size={15} /></button>
          </div>
          {topPanel === "notices" ? (
            <div className="notice-list">
              <article className={`notice-status permission-${notificationPermission}`}>
                <span>{getNotificationPermissionLabel(notificationPermission)}</span>
                <p>{reminderStatus}</p>
              </article>
              {todayReminders.length ? todayReminders.map((task) => (
                <article className="notice-item" key={task.id}>
                  <div className="notice-main">
                    <span>{getTaskReminderLabel(task) || task.time}</span>
                    <p>{task.title}</p>
                  </div>
                  <button type="button" onClick={() => snoozeTask(task, 10)}>稍后 10 分钟</button>
                </article>
              )) : <p className="empty-copy">今天还没有提醒。</p>}
            </div>
          ) : (
            <div className="settings-list">
              <div className="setting-group">
                <span>主题风格</span>
                <div className="segmented theme-segmented" role="group" aria-label="主题风格">
                  {THEME_OPTIONS.map((option) => (
                    <button
                      className={theme === option.id ? "is-selected" : ""}
                      key={option.id}
                      type="button"
                      onClick={() => updateTheme(option.id)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="setting-group">
                <span>视觉模式</span>
                <div className="segmented" role="group" aria-label="视觉模式">
                  <button className={visualMode === "standard" ? "is-selected" : ""} type="button" onClick={() => updateVisualMode("standard")}>标准</button>
                  <button className={visualMode === "quiet" ? "is-selected" : ""} type="button" onClick={() => updateVisualMode("quiet")}>低干扰</button>
                  <button className={visualMode === "minimal" ? "is-selected" : ""} type="button" onClick={() => updateVisualMode("minimal")}>极简</button>
                </div>
              </div>
              <SwitchRow label="桌面常驻显示" checked={isDesktopResident} onChange={(checked) => { void updateDesktopResident(checked); }} />
              <SwitchRow label="窗口置顶" checked={isPinned} onChange={(checked) => { if (checked !== isPinned) void togglePinned(); }} />
              <SwitchRow label="交互模式" checked={isInteractiveMode} onChange={toggleInteractionModeSetting} />
              <SwitchRow label="开机自启" checked={autoStart} onChange={updateAutoStart} />
              <SwitchRow label="关闭到托盘" checked={closeToTray} onChange={updateCloseToTray} />
              <label className="setting-range">
                <span>背景透明</span>
                <input name="settings-opacity" type="range" min="42" max="92" value={opacity} onInput={(event) => updateOpacity(Number(event.currentTarget.value))} />
                <strong>{opacity}%</strong>
              </label>
              <div className="setting-data">
                <span>数据安全</span>
                <div className="data-actions">
                  <button type="button" onClick={handleExportData}>导出 JSON</button>
                  <button type="button" onClick={handleCreateBackup}>创建备份</button>
                </div>
                <p title={dataLocation}>{dataLocation || "数据目录将在桌面应用中显示"}</p>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {!isInteractiveMode ? (
        <div className="mode-banner is-visible" aria-live="polite">
          <EyeOff size={14} />
          <span>只看模式</span>
          <em>当前为安全只读，可点小眼睛或按 {TOGGLE_INTERACTION_SHORTCUT} 恢复</em>
        </div>
      ) : null}

      <section className="content">
        <section className="calendar-area">
          <div className="month-header">
            <div className="daily-quote">
              <span className="quote-label">每日一语 · {monthTitle}</span>
              <h1 className="quote-text">把今天放在眼前，把杂念留在远处。</h1>
              <span className="quote-meta">适合常驻桌面的轻提醒，不抢走注意力。</span>
            </div>
            <div className="month-actions">
              <button className="small-btn" title="上个月" onClick={() => jumpMonth(-1)}><ChevronLeft size={17} /></button>
              <button className="small-btn text" onClick={goToday}>今天</button>
              <button className={`small-btn text ${isMonthExpanded ? "is-on" : ""}`} onClick={() => setIsMonthExpanded((current) => !current)}>{isMonthExpanded ? "收起" : "月历"}</button>
              <button className="small-btn" title="下个月" onClick={() => jumpMonth(1)}><ChevronRight size={17} /></button>
            </div>
          </div>

          <div className="today-strip">
            <Metric label="待办" value={`${tasks.length} 项`} hint={`${stats.doneCount} 项已完成`} />
            <Metric label="提醒" value={nextReminder?.time ?? "无"} hint={nextReminder ? "提前 10 分钟" : "暂无提醒"} />
            <Metric label="农历" value={selectedMeta?.lunar ?? "--"} hint={selectedMeta?.holiday ? `标记：${selectedMeta.holiday}` : "所选日期"} />
          </div>

          <section className="today-focus" aria-label="今日焦点">
            <div className="focus-copy">
              <span>{selectedDateKey === TODAY_KEY ? "今日焦点" : `${displayDate(selectedDateKey)} 焦点`}</span>
              {focusTasks.length ? (
                <ol className="focus-task-list">
                  {focusTasks.map((task) => (
                    <li className={task.done ? "is-done" : ""} key={task.id}>
                      <strong>{task.title}</strong>
                      <em>{task.done ? "已完成" : getTaskReminderLabel(task) || ""}</em>
                    </li>
                  ))}
                </ol>
              ) : (
                <>
                  <strong>这一天还没有待办</strong>
                  <em>先记录一件真正要做的事</em>
                </>
              )}
              {tasks.length > focusTasks.length ? <em>还有 {tasks.length - focusTasks.length} 条，点击日期查看全部</em> : null}
            </div>
            <button type="button" onClick={() => openQuickAddEditor()}>
              <Plus size={15} />
              <span>添加</span>
            </button>
          </section>

          <div className="calendar-shell">
            <div className="week-row" aria-hidden="true">
              {"一二三四五六日".split("").map((day) => <span key={day}>{day}</span>)}
            </div>
            <div className="calendar-grid">
              {visibleCalendarDays.map((day) => {
                const dayTasks = tasksByDate[day.dateKey] ?? [];
                const openTasks = dayTasks.filter((task) => !task.done);
                const dayReminderCount = dayTasks.filter((task) => task.reminderAt || /^\d{2}:\d{2}$/.test(task.time)).length;
                return (
                  <button
                    className={`day ${day.muted ? "muted" : ""} ${day.today ? "today" : ""} ${day.dateKey === selectedDateKey ? "active" : ""}`}
                    key={day.dateKey}
                    type="button"
                    onClick={() => selectDate(day)}
                  >
                    <span className="day-top">
                      <span className="solar">{day.day}</span>
                      <span className="lunar">{day.lunar}</span>
                    </span>
                    <span className="day-bottom">
                      {day.holiday ? <span className="holiday">{day.holiday}</span> : <span />}
                      {day.event || dayTasks.length ? <span className="event-dot" /> : null}
                    </span>
                    {dayTasks.length ? (
                      <span className="day-summary">
                        <span className="day-summary-main">{openTasks.length ? `${openTasks.length} 待办` : "已完成"}</span>
                        {dayReminderCount ? <span className="day-summary-sub">{dayReminderCount} 提醒</span> : null}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <section className={`day-editor ${isEditorOpen ? "" : "is-hidden"}`} aria-label="当天清单编辑器">
            <div className="editor-head">
              <div className="editor-date">
                <strong>{fullDisplayDate(selectedDateKey)}</strong>
                <span>{weekdayLabel(selectedDateKey)} · 农历{selectedMeta?.lunar ?? ""}</span>
              </div>
              <button className="small-btn" title="收起清单" onClick={() => { setIsEditorOpen(false); setOptionPanel(null); showToast("清单已收起，点击日期可重新打开"); }}><X size={17} /></button>
            </div>
            <div className="editor-body">
              <form className="editor-add" onSubmit={handleAddTask}>
                <input ref={inputRef} name="new-task-title" type="text" placeholder="给这一天添加待办" />
                <button type="submit" title="添加"><Plus size={17} /></button>
              </form>
              <div className="editor-list">
                {tasks.length ? tasks.map((task, index) => (
                  <article className={`editor-task ${task.done ? "done" : ""}`} key={task.id}>
                    <span className="editor-task-number">{index + 1}.</span>
                    {editingTaskId === task.id ? (
                      <input
                        className="editor-task-input"
                        name={`task-title-${task.id}`}
                        value={editingTitle}
                        autoFocus
                        onChange={(event) => setEditingTitle(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") saveTaskTitle(task.id);
                          if (event.key === "Escape") setEditingTaskId(null);
                        }}
                      />
                    ) : (
                      <span className="editor-task-content">
                        <span className="editor-task-title">{task.title}{task.repeat ? ` · ${task.repeat}` : ""}</span>
                        {getTaskReminderLabel(task) ? (
                          <span className="editor-task-reminder">
                            <Bell size={11} />
                            {getTaskReminderLabel(task)}
                          </span>
                        ) : null}
                      </span>
                    )}
                    <div className="editor-task-actions">
                      {editingTaskId === task.id ? (
                        <button className="icon-action" title="保存" type="button" onClick={() => saveTaskTitle(task.id)}><Save size={13} /></button>
                      ) : (
                        <button className="icon-action" title="编辑" type="button" onClick={() => startEditTask(task)}><Edit3 size={13} /></button>
                      )}
                      <button
                        className={`icon-action ${activeTask?.id === task.id && optionPanel === "reminder" ? "is-on" : ""}`}
                        title="设置这条待办的提醒"
                        type="button"
                        onClick={() => openOptions("reminder", task.id)}
                      >
                        <Bell size={13} />
                      </button>
                      <button className="icon-action" title="删除" type="button" onClick={() => deleteTask(task.id)}><Trash2 size={13} /></button>
                      <button className="editor-check" title={task.done ? "标记未完成" : "标记完成"} type="button" onClick={() => toggleTask(task.id)}><Check size={12} /></button>
                    </div>
                  </article>
                )) : (
                  <div className="editor-empty">这一天还没有安排<br />直接在上方输入一件事</div>
                )}
              </div>
              <div className="editor-tools" aria-label="待办功能">
                <button className={`editor-tool ${optionPanel === "repeat" ? "is-on" : ""}`} type="button" title="设置重复" onClick={() => openOptions("repeat")}><Repeat2 size={14} /><span>重复</span></button>
              </div>
              {optionPanel ? (
                <div className="editor-option-panel is-open" aria-live="polite">
                  {optionPanel === "reminder" ? (
                    <>
                      <span className="option-title">给“{activeTask?.title}”设置提醒</span>
                      <div className="option-row">
                        {["无提醒", "10 分钟后", "15:30", "17:00"].map((time) => (
                          <button
                            type="button"
                            className={`option-chip ${activeTask?.time === time ? "is-selected" : ""}`}
                            key={time}
                            onClick={() => applyReminderPreset(time)}
                          >
                            {time === "15:30" || time === "17:00" ? `今天 ${time}` : time}
                          </button>
                        ))}
                      </div>
                      <div className="reminder-custom">
                        <label>
                          <span>日期</span>
                          <button
                            className="reminder-date-trigger"
                            type="button"
                            onClick={() => setIsReminderCalendarOpen((current) => !current)}
                          >
                            {displayDate(reminderDate)}
                            <CalendarDays size={13} />
                          </button>
                        </label>
                        <label>
                          <span>时间</span>
                          <input
                            name="reminder-time"
                            type="text"
                            inputMode="numeric"
                            placeholder="09:00"
                            maxLength={5}
                            value={reminderTime}
                            onChange={(event) => setReminderTime(event.currentTarget.value)}
                          />
                        </label>
                        <button type="button" onClick={applyCustomReminder}>保存提醒</button>
                      </div>
                      {isReminderCalendarOpen ? (
                        <div className="reminder-calendar" aria-label="选择提醒日期">
                          <div className="reminder-calendar-head">
                            <button type="button" title="上个月" onClick={() => setReminderPickerMonth((month) => addMonths(month, -1))}><ChevronLeft size={13} /></button>
                            <strong>{reminderPickerMonth.getFullYear()} 年 {reminderPickerMonth.getMonth() + 1} 月</strong>
                            <button type="button" title="下个月" onClick={() => setReminderPickerMonth((month) => addMonths(month, 1))}><ChevronRight size={13} /></button>
                          </div>
                          <div className="reminder-week-row" aria-hidden="true">
                            {"一二三四五六日".split("").map((day) => <span key={day}>{day}</span>)}
                          </div>
                          <div className="reminder-date-grid">
                            {reminderCalendarDays.map((day) => (
                              <button
                                className={`reminder-date ${day.muted ? "muted" : ""} ${day.dateKey === reminderDate ? "active" : ""} ${day.today ? "today" : ""}`}
                                key={day.dateKey}
                                type="button"
                                onClick={() => selectReminderDate(day)}
                              >
                                <span>{day.day}</span>
                                {day.holiday ? <em>{day.holiday}</em> : null}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <span className="option-title">设置重复规则</span>
                      <div className="option-row">
                        {["", "每天", "工作日", "每周"].map((repeat) => (
                          <button
                            className={`option-chip ${(activeTask?.repeat ?? "") === repeat ? "is-selected" : ""}`}
                            key={repeat || "none"}
                            onClick={() => applyRepeat(repeat)}
                          >
                            {repeat || "不重复"}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : null}
              <details className="editor-note">
                <summary>当日便签</summary>
                <textarea
                  spellCheck={false}
                  value={note}
                  name="inline-daily-note"
                  placeholder="记录这一天的临时信息。"
                  onChange={(event) => handleNoteInput(event.target.value)}
                />
                <p>{noteFoot}</p>
              </details>
            </div>
            <div className="task-insights">
              <Insight label="完成率" value={`${stats.percent}%`} />
              <Insight label="预计专注" value={`${Math.max(stats.openCount, 1) * 25}m`} />
              <Insight label="连续记录" value="6 天" />
            </div>
          </section>
        </section>
      </section>

      <footer className="bottom-strip">
        <span>{isMonthExpanded ? "完整月历已展开，点击收起回到桌面小组件。" : "桌面小组件：只保留今天、本周和下一步。"}</span>
        <span className="shortcut-hint">快捷键：{TOGGLE_INTERACTION_SHORTCUT} 只看 / {QUICK_ADD_SHORTCUT} 快速添加</span>
      </footer>
      <div className={`feedback-toast ${isToastVisible ? "is-visible" : ""}`} role="status" aria-live="polite">{toast}</div>
    </main>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <article className="metric">
      <span className="label">{label}</span>
      <strong>{value}</strong>
      <em>{hint}</em>
    </article>
  );
}

function getReminderParts(task: Task | undefined, fallbackDate: string) {
  if (task?.reminderAt) {
    const [date = fallbackDate, time = "09:00"] = task.reminderAt.split("T");
    return { date, time: time.slice(0, 5) };
  }

  if (task && /^\d{2}:\d{2}$/.test(task.time)) {
    return { date: fallbackDate, time: task.time };
  }

  return { date: fallbackDate, time: "09:00" };
}

function formatReminderDate(dateKey: string) {
  return dateKey === TODAY_KEY ? "今天" : displayDate(dateKey);
}

function getTaskReminderLabel(task: Task) {
  if (task.reminderAt) {
    const [dateKey = task.date, time = ""] = task.reminderAt.split("T");
    return `${formatReminderDate(dateKey)} ${time.slice(0, 5)}`.trim();
  }

  if (/^\d{2}:\d{2}$/.test(task.time)) {
    return `${formatReminderDate(task.date)} ${task.time}`;
  }

  return "";
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error || "已保留普通窗口模式");
}

function getNotificationPermissionLabel(permission: NotificationPermissionState) {
  if (permission === "granted") return "通知已允许";
  if (permission === "denied") return "通知被拒绝";
  if (permission === "unsupported") return "通知不可用";
  return "通知待授权";
}

function getThemeLabel(theme: ThemeName) {
  return THEME_OPTIONS.find((option) => option.id === theme)?.label ?? "桌面玻璃";
}

function Insight({ label, value }: { label: string; value: string }) {
  return (
    <div className="insight">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="switch-row">
      <span>{label}</span>
      <input name={`setting-${label}`} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

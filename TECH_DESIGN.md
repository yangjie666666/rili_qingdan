# 桌面日历清单 V0 技术设计

> 状态：V0 技术设计基准  
> 日期：2026-05-07  
> 产品依据：`V0_PRD.md`  
> 当前工程：React + TypeScript + Vite + Tauri v2  
> 核心目标：验证“融入桌面的轻量时间层”，不是先做完整日历生态

## 1. 技术目标

V0 的技术目标不是堆功能，而是把桌面常驻体验做成立：

1. 窗口像桌面信息层，而不是普通应用窗口。
2. 用户可在“只看模式”和“交互模式”之间快速切换。
3. 日期、待办、便签、提醒全部本地持久化。
4. Windows 通知温和、可靠、可补偿。
5. 应用可托盘后台运行，关闭主窗口不影响提醒。
6. 在无网络状态下完整可用。

## 2. 技术栈

| 层级 | 选择 | V0 用途 |
|---|---|---|
| 桌面壳 | Tauri v2 | 无边框窗口、透明、穿透、托盘、快捷键、通知 |
| 前端 | React + TypeScript + Vite | 日历、清单、便签、设置、状态呈现 |
| 本地数据库 | SQLite | 任务、便签、提醒、设置、节假日数据 |
| 图标 | lucide-react | UI 图标，保持低干扰风格 |
| 通知 | Tauri Notification Plugin | Windows Toast 通知 |
| 快捷键 | Tauri Global Shortcut Plugin | 只看/交互模式、快速添加 |
| 开机启动 | Tauri Autostart Plugin | 可选开机自启 |
| 托盘 | Tauri core tray | 后台运行、模式切换、退出 |
| 文件打开 | tauri-plugin-opener | 打开数据目录、导出目录 |

官方能力依据：

- Tauri WindowOptions 支持 `transparent`、`shadow`、`decorations` 等窗口参数；窗口 API 权限中包含 `set_ignore_cursor_events`，可用于鼠标事件穿透。参考：[Tauri Window API](https://v2.tauri.app/ja/reference/javascript/api/namespacewindow/) 与 [Core Permissions](https://v2.tauri.app/reference/acl/core-permissions/)。
- Global Shortcut 插件用于注册系统级快捷键。参考：[Tauri Global Shortcut](https://v2.tauri.app/plugin/global-shortcut/)。
- SQL 插件支持 SQLite。参考：[Tauri SQL Plugin](https://v2.tauri.app/plugin/sql/)。
- Notification 插件用于发送原生系统通知。参考：[Tauri Notification Plugin](https://v2.tauri.app/plugin/notification/)。
- Autostart 插件用于开机启动。参考：[Tauri Autostart Plugin](https://v2.tauri.app/plugin/autostart/)。

## 3. 当前工程状态

已具备：

- React/Vite/Tauri 工程骨架。
- React/Tauri 高保真交互原型：
  - 月份切换。
  - 日期清单浮层。
  - 待办新增、编辑、删除、勾选。
  - 每条待办独立提醒 UI。
  - 当日便签。
  - 顶部提醒和设置面板。
  - 标准 / 低干扰 / 极简视觉模式。
- Tauri 桌面壳：
  - 无边框透明窗口。
  - 自定义拖拽区域。
  - 置顶开关。
  - 托盘菜单。
  - 全局快捷键技术验证。
  - Tauri notification 插件。
  - 关闭窗口隐藏到后台。
- SQLite 阶段 1：
  - 使用 Rust 侧 `rusqlite` bundled 依赖。
  - 启动时创建 `calendar-list.db`。
  - 已创建 `schema_migrations`、`tasks`、`notes`、`settings`。
  - 已提供 `load_app_data`、`save_tasks_for_date`、`save_note`、`save_setting` commands。
- 提醒 V0：
  - 基于 `tasks.reminder_at` / `tasks.reminded_at` 做本地轮询调度。
  - 已实现 Windows Toast 通知和启动后错过提醒补发。
  - 已支持应用内稍后 10 分钟。
- 桌面小组件收起态：
  - 默认展示今日焦点，不再把收起态做成缩小版月历。
  - 今日焦点最多展示 2 条待办，完成项同步弱化和删除线。
  - 月历降级为一周预览，完整月历通过“月历/收起”切换。
- `npm run build` 通过。
- `cargo check` 通过。
- `npm run tauri -- build --debug` 通过。

当前配置差距：

- SQL 未采用 Tauri SQL 插件，当前采用 Rust 侧 `rusqlite` 封装。
- 未安装 Autostart 插件。
- 前端 repository 仍较薄，后续应拆分 Task / Note / Settings repository。
- 未实现通知动作按钮、睡眠后复杂补偿和独立提醒表。
- 已实现 JSON 导出和手动备份；未实现 JSON 导入、ICS 导出和自动备份。
- WorkerW / Progman 桌面嵌入已冻结为实验项，不进入 V0 验收。

## 4. 架构概览

```mermaid
flowchart LR
  UI["React UI"]
  UIState["UI State"]
  Service["Frontend Services"]
  Bridge["Tauri Commands / Plugins"]
  Window["Window Controller"]
  Shortcut["Shortcut Controller"]
  Tray["Tray Controller"]
  Scheduler["Reminder Scheduler"]
  DB["SQLite"]
  Notify["Windows Toast"]
  FS["Import / Export / Backup"]

  UI --> UIState
  UIState --> Service
  Service --> Bridge
  Bridge --> Window
  Bridge --> Shortcut
  Bridge --> Tray
  Bridge --> Scheduler
  Bridge --> DB
  Scheduler --> Notify
  Bridge --> FS
```

## 5. 前端模块设计

建议结构：

```text
src/
  app/
    App.tsx
  components/
    calendar/
      CalendarView.tsx
      CalendarCell.tsx
      DayEditor.tsx
    tasks/
      TaskList.tsx
      TaskInput.tsx
      TaskToolbar.tsx
    notes/
      DailyNote.tsx
    reminders/
      ReminderTimeline.tsx
      ReminderPanel.tsx
    settings/
      SettingsPanel.tsx
      ModeIndicator.tsx
    window/
      WindowControls.tsx
      QuickAdd.tsx
  services/
    calendarService.ts
    taskService.ts
    noteService.ts
    reminderService.ts
    settingsService.ts
    windowService.ts
    importExportService.ts
  repositories/
    taskRepository.ts
    noteRepository.ts
    reminderRepository.ts
    settingsRepository.ts
    calendarMetadataRepository.ts
  types/
    domain.ts
```

V0 当前可以先不拆完，但新增持久化和 Tauri API 时应从 `services/` 和 `repositories/` 开始拆，避免继续扩大单个 `App.tsx`。

## 6. Tauri 原生能力设计

### 6.1 无边框透明窗口

配置目标：

```json
{
  "decorations": false,
  "transparent": false,
  "shadow": true,
  "resizable": true,
  "minWidth": 390,
  "minHeight": 520
}
```

前端要求：

- 当前 `transparent` 设为 `false`，优先规避 WebView2 透明窗口黑屏。
- 桌面融合先通过半透明材质、低干扰视觉、收起态小组件和普通窗口层级实现。
- 未完成 WebView2 兼容验证前，不把原生透明窗口作为 V0 验收前提。
- 主容器背景使用半透明层，不使用纯白固定块。
- 字体区域使用可读遮罩，不把整块窗口做成高不透明玻璃。
- CSS 提供三类视觉模式：
  - `normal`：轻透明、柔和边界。
  - `minimal`：无阴影、弱边界。
  - `performance`：关闭 blur、阴影、过渡动画。

验收：

- 深色、浅色、复杂壁纸下文字可读。
- 无系统标题栏和边框。
- 透明背景不出现黑底或白底。

### 6.2 只看模式 / 交互模式

核心实现：

- V0 当前策略：只看模式先采用 UI 只读，不再默认启用真实鼠标穿透。
- 真实鼠标穿透可作为 P1 增强，必须配合快捷键和托盘菜单逃生入口。
- 通过 Global Shortcut 注册 `CommandOrControl+Shift+P`。
- 托盘菜单提供“切换只看模式”入口。

权限要求：

`src-tauri/capabilities/default.json` 需包含：

- `core:window:allow-set-ignore-cursor-events`
- `core:window:allow-set-always-on-top`
- `core:window:allow-start-dragging`
- `core:window:allow-set-decorations`
- `global-shortcut:allow-register`
- `global-shortcut:allow-unregister`

交互约束：

- 进入只看模式前必须显示 1.5 秒提示：`只看模式已开启，按 Ctrl+Shift+P 恢复交互`。
- 托盘菜单必须始终可用，避免用户忘记快捷键。
- 首次使用只看模式前显示一次说明。
- 只看模式和固定到桌面不是同一概念：固定/置顶不应影响产品可操作性，只看模式才会禁用内容交互。

### 6.3 快速添加

V0 实现建议：

- `CommandOrControl+Shift+N` 打开快速添加浮层。
- 快速添加优先定位到今天。
- 用户输入后回车保存。
- 保存成功后浮层自动关闭，主窗口不必抢焦点。

实现方式：

- V0 可以先复用主窗口内的 `QuickAdd` 层。
- 若主窗口处于只看模式，快捷键应先关闭穿透，再显示快速添加。
- V1 再考虑独立小窗口。

### 6.4 托盘与关闭行为

托盘菜单：

- 显示 / 隐藏主窗口。
- 切换只看模式。
- 快速添加。
- 会议模式开关。
- 今日提醒。
- 退出。

关闭行为：

- 点击关闭按钮默认隐藏窗口，不退出进程。
- 只有托盘菜单“退出”才真正结束应用。
- 退出前取消内存调度器，保证下次启动补偿提醒。

### 6.5 置顶、锁定与拖拽

置顶：

- 调用窗口 `set_always_on_top`。
- 设置持久化到 SQLite。

锁定位置：

- 前端状态控制拖拽区域。
- 锁定后隐藏或禁用拖拽手柄。

拖拽：

- 只允许标题区域和边缘 20px 触发 `startDragging`。
- 不在清单、输入框、按钮区域触发拖动。

## 7. 数据模型与 SQLite

详细表结构以 `DATA_MODEL.md` 为准。V0 阶段 1 先覆盖以下实体：

- `tasks`
- `notes`
- `settings`

V0 后续阶段再接入：

- `reminders`
- `recurrence_rules`
- `calendar_days`

不在 SQLite V0 阶段 1 建表：

- `users`
- `accounts`
- `sync_jobs`
- `external_calendars`
- `personal_dates`
- `backups`

### 7.1 Repository 边界

所有数据库访问集中在 repository：

- `TaskRepository`
  - `listByDate(dateKey)`
  - `create(task)`
  - `update(task)`
  - `softDelete(id)`
- `NoteRepository`
  - `getByDate(dateKey)`
  - `upsert(dateKey, content)`
- `ReminderRepository`
  - `listPending(now)`
  - `markTriggered(id)`
  - `snooze(id, minutes)`
  - `markCompensated(id)`
- `SettingsRepository`
  - `getAll()`
  - `set(key, value)`
  - `CalendarDaysRepository`
    - `listMonth(year, month)`
    - `importYear(year, rows)`

### 7.2 数据存储位置

默认：

- SQLite：应用数据目录。
- 自动备份：用户文档目录下 `日历清单/backups`。
- 导出文件：用户选择路径。

首次启动：

- 显示数据位置说明。
- 提供“打开数据目录”入口。

## 8. 提醒系统

### 8.1 提醒数据流

```mermaid
sequenceDiagram
  participant UI as React UI
  participant Repo as ReminderRepository
  participant Sch as Scheduler
  participant Noti as Windows Toast

  UI->>Repo: create/update reminder
  Repo-->>Sch: reload pending reminders
  Sch->>Sch: schedule timer
  Sch->>Noti: notify at remind_at
  Noti-->>UI: user clicks / snoozes
  UI->>Repo: mark triggered or snooze
```

### 8.2 温柔提醒策略

默认策略：

- 使用 Windows Toast。
- 默认静音。
- 不弹出主窗口。
- 通知操作按钮：
  - 完成。
  - 稍后 5 分钟。
  - 稍后 15 分钟。
  - 稍后 1 小时。

会议模式：

- 设置 `meeting_mode_enabled = true`。
- 会议模式期间不发送声音、不强制弹窗。
- 到点提醒进入“静默提醒池”。
- 关闭会议模式后显示聚合提示。

### 8.3 错过提醒补偿

启动时：

1. 查询 `remind_at < now`、未触发、未完成的提醒。
2. 若不在会议模式，显示聚合通知。
3. 标记 `compensated_at`，避免重复提醒。

睡眠恢复：

- V0 不做系统级唤醒。
- 应用恢复前台或定时 tick 时检查错过提醒。

## 9. 导入导出与备份

### 9.1 JSON

用途：

- 完整数据迁移。
- 本地备份恢复。

导出范围：

- tasks
- notes
- reminders
- settings
- calendar_days

不导出：

- 运行时 UI 状态。
- 临时 toast。
- 已软删除且超过保留期的数据。

### 9.2 ICS

用途：

- 让手机日历或其他日历软件可导入。

V0 范围：

- 仅导出未完成任务和个人重要日期。
- 每条任务生成 `VEVENT`。
- 有提醒时间的任务写入 `VALARM`。

### 9.3 自动备份

策略：

- 每日首次启动后检查是否已备份。
- 若未备份，复制 SQLite 或导出压缩 JSON。
- 默认保留最近 30 天。
- 备份失败只提示，不阻塞主功能。

## 10. 节假日、农历与调休

V0 不依赖在线 API。

建议：

- `calendar_days` 按年份内置。
- 每年通过版本更新补充下一年数据。
- 支持用户手动导入年份数据包。

数据字段：

- `date_key`
- `lunar_date`
- `solar_term`
- `public_holiday_name`
- `is_day_off`
- `is_adjusted_workday`
- `workday_label`

验收重点：

- 调休日必须显式展示“班”。
- 不只展示节日，还展示本周工作天数和下个假期倒计时。

## 11. 性能设计

### 11.1 资源目标

- 冷启动：目标小于 1 秒。
- 空闲内存：目标小于 80MB。
- 安装包体积：目标小于 15MB；若受 WebView2 / Tauri 打包策略影响，应记录实际值。

### 11.2 前端性能策略

- 日历格固定 42 个 cell，不做无限列表。
- 避免昂贵 blur 覆盖整个窗口，只在必要遮罩层使用。
- 非编辑状态减少动画。
- 性能模式关闭：
  - backdrop-filter
  - box-shadow
  - transition
  - 大面积透明叠层

### 11.3 调度性能策略

- 提醒调度只维护未来 N 天内的内存 timer，建议 N=30。
- 远期提醒只存在数据库，不全部注册 timer。
- 每次任务变更只刷新相关日期提醒。

## 12. 权限与安全

Tauri v2 权限最小化原则：

- 只开放当前功能需要的 capability。
- 文件导入导出只允许用户主动选择路径。
- 数据库访问只访问应用 SQLite 文件。
- 全局快捷键仅注册用户可配置的固定快捷键。

首批 capability：

```json
{
  "permissions": [
    "core:window:allow-set-ignore-cursor-events",
    "core:window:allow-set-always-on-top",
    "core:window:allow-start-dragging",
    "core:window:allow-set-shadow",
    "core:window:allow-set-size",
    "core:window:allow-set-position",
    "global-shortcut:allow-register",
    "global-shortcut:allow-unregister",
    "notification:allow-notify",
    "notification:allow-request-permission",
    "autostart:allow-enable",
    "autostart:allow-disable",
    "autostart:allow-is-enabled",
    "sql:default"
  ]
}
```

实际权限名称以安装插件后生成的 schema 和官方文档为准，落地时需验证。

## 13. 测试策略

### 13.1 单元测试

- 日期 key 和月份网格生成。
- 任务完成率。
- 今日聚焦排序。
- 提醒补偿规则。
- ICS 生成。
- JSON 导入导出。

### 13.2 集成测试

- 任务 CRUD 写入 SQLite。
- 便签 debounce 保存。
- 设置持久化。
- 会议模式静默提醒。
- 自动备份生成。

### 13.3 桌面行为测试

必须在 Windows 真机验证：

- 无边框透明窗口。
- 鼠标穿透后能点击桌面文件。
- 快捷键能恢复交互模式。
- 托盘菜单能切换模式并退出。
- 关闭窗口后提醒仍能触发。
- 睡眠/恢复后的提醒补偿。
- 开机自启。

### 13.4 视觉测试

- 浅色壁纸。
- 深色壁纸。
- 高复杂度壁纸。
- 390px 小尺寸。
- 1120px 默认尺寸。
- 性能模式。

## 14. 开发顺序

### 阶段 1：桌面壳基础

1. 配置无边框透明窗口。
2. 调整 CSS 支持透明背景和可读遮罩。
3. 增加窗口拖拽区域。
4. 接入置顶真实 API。

交付：应用像桌面信息层，而不是普通窗口。

### 阶段 2：只看/交互模式

1. 保留当前 UI 只读方案。
2. 完善首次说明和托盘恢复入口。
3. 真实鼠标穿透作为 P1 增强，不作为 V0 阶段阻塞项。

交付：用户能明确知道当前是否可交互，并能稳定恢复交互状态。

### 阶段 3：SQLite 持久化

1. 已接入 Rust 侧 `rusqlite` bundled 依赖。
2. 已创建 migration。
3. 已接入任务、提醒字段、便签、设置。
4. 待拆分正式 repository 层。
5. 待补 reminders 独立表。

交付：任务、便签、基础设置和提醒 V0 字段可写入本地 SQLite。

### 阶段 4：温柔提醒

1. 已安装 Notification 插件。
2. 已建应用内 Scheduler。
3. 已实现 Toast、启动后错过提醒补发和应用内稍后 10 分钟。
4. 待建独立 ReminderRepository。
5. 待补通知动作按钮、睡眠补偿和会议模式。

交付：提醒不打扰，但不漏。

### 阶段 5：导出与备份

1. 已实现 JSON 导出。
2. 已实现手动备份。
3. 待实现 JSON 导入。
4. 待实现每日自动备份。
5. 待实现 ICS 导出。

交付：用户能迁移和恢复数据。

### 阶段 6：节假日与性能模式

1. 导入年度日历元数据。
2. 展示调休、工作日、假期倒计时。
3. 增加性能模式。
4. 做资源占用记录。

交付：信息可信，常驻不拖慢电脑。

## 15. 主要风险

| 风险 | 影响 | 应对 |
|---|---|---|
| 鼠标穿透后用户找不到恢复入口 | 高 | 快捷键 + 托盘菜单 + 首次说明 |
| 透明窗口在部分 Windows/WebView2 环境显示异常 | 高 | 保留非透明兼容模式 |
| 关闭窗口后提醒不触发 | 高 | 默认关闭到托盘，退出需二次确认 |
| 通知按钮能力受系统限制 | 中 | V0 先保证 Toast 到达，动作按钮按平台能力降级 |
| 内存目标过严 | 中 | 实测记录，提供性能模式 |
| 节假日数据错误 | 高 | 年度数据独立验收，调休单独测试 |

## 16. 当前工程文件状态

第一轮基础工程已经完成，以下文件是后续接手时需要重点维护的实现入口：

- `src-tauri/tauri.conf.json`
  - `decorations: false`
  - `transparent: false`，规避 WebView2 透明窗口黑屏
  - 窗口尺寸仍可由前端服务在运行时调整
- `src-tauri/Cargo.toml`
  - 已启用 tray feature。
  - 已接入 Global Shortcut、Notification、Opener。
  - SQLite 当前使用 Rust 侧 `rusqlite`，未使用 Tauri SQL 插件。
  - Autostart 仍未接入。
- `src-tauri/src/lib.rs`
  - 初始化插件、建托盘菜单、拦截关闭事件改为隐藏窗口。
  - 提供 SQLite、导出、备份、窗口模式相关 commands。
- `src-tauri/capabilities/default.json`
  - 维护窗口、快捷键、通知、opener 等权限。
- `src/services/windowService.ts`
  - 封装置顶、拖拽、模式切换、全局快捷键和小组件窗口尺寸。
- `src/services/localStorageService.ts`
  - 通过 Tauri commands 读写 SQLite、导出 JSON、创建手动备份。
- `src/services/reminderScheduler.ts`
  - 本地轮询提醒、Toast 通知、错过提醒补发。
- `src/styles.css`
  - 主题令牌、桌面小组件收起态、今日焦点、日期编辑器受控面板。

下一轮不应重做基础工程，而应继续完成 M5 桌面融合验收和 M6 数据迁移闭环。

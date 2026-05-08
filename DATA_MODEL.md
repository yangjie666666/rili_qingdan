# 日历清单 V0 数据模型

> 状态：开发前置文档  
> 日期：2026-05-08  
> 存储：SQLite  

## 1. 设计原则

- 本地优先。
- 任务、提醒、便签是核心实体。
- 删除采用软删除，降低误删风险。
- 不提前引入云同步字段。
- 所有时间统一存 ISO 8601 字符串。
- 日期字段使用 `YYYY-MM-DD`，方便按天查询。

## 1.1 当前实现状态

截至 2026-05-08，工程已完成 SQLite 阶段 1：

- 已创建：`schema_migrations`、`tasks`、`notes`、`settings`。
- 已实现：任务、便签、基础设置的本地读写；基于 `tasks.reminder_at` / `tasks.reminded_at` 的提醒 V0 调度；JSON 导出和手动备份。
- 未实现：独立 `reminders` 表、`recurrence_rules` 表、`calendar_days` 数据导入、通知动作按钮。

阶段 1 为了保留当前原型 UI，`tasks` 暂存 `time`、`reminder_at`、`reminded_at`、`repeat` 字段。提醒 V0 先不拆独立 `reminders` 表，后续做稍后提醒、通知动作、复杂重复时再迁移。

## 2. 实体关系

```mermaid
erDiagram
  tasks ||--o{ reminders : has
  tasks ||--o| recurrence_rules : has
  notes }o--|| calendar_days : belongs_to
  tasks }o--|| calendar_days : belongs_to

  tasks {
    text id PK
    text date
    text title
    integer is_done
    integer sort_order
    text created_at
    text updated_at
    text completed_at
    text deleted_at
  }

  reminders {
    text id PK
    text task_id FK
    text remind_at
    integer offset_minutes
    integer is_triggered
    text triggered_at
    text created_at
    text updated_at
    text deleted_at
  }

  recurrence_rules {
    text id PK
    text task_id FK
    text type
    text created_at
    text updated_at
    text deleted_at
  }

  notes {
    text id PK
    text date
    text content
    text created_at
    text updated_at
    text deleted_at
  }

  calendar_days {
    text date PK
    text lunar_label
    text solar_term
    text holiday_name
    text workday_type
    text source_version
  }
```

## 3. 表定义

### 3.1 `tasks`

按日期归属的待办事项。

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | text | 主键，UUID |
| `date` | text | 所属日期，格式 `YYYY-MM-DD` |
| `title` | text | 任务标题 |
| `time` | text | 当前 UI 展示用提醒标签，阶段 1 字段 |
| `reminder_at` | text nullable | 当前 UI 自定义提醒时间，阶段 1 字段 |
| `reminded_at` | text nullable | 提醒 V0 已发送时间，防止重启后重复提醒 |
| `is_done` | integer | 0 未完成，1 已完成 |
| `repeat` | text nullable | 当前 UI 基础重复标签，阶段 1 字段 |
| `sort_order` | integer | 当天排序 |
| `created_at` | text | 创建时间 |
| `updated_at` | text | 更新时间 |
| `completed_at` | text nullable | 完成时间 |
| `deleted_at` | text nullable | 软删除时间 |

索引：

- `idx_tasks_date_deleted(date, deleted_at)`
- `idx_tasks_done(is_done)`

### 3.2 `reminders`

任务提醒。

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | text | 主键，UUID |
| `task_id` | text | 关联 `tasks.id` |
| `remind_at` | text | 实际提醒时间 |
| `offset_minutes` | integer | 提前提醒分钟数 |
| `is_triggered` | integer | 是否已触发 |
| `triggered_at` | text nullable | 触发时间 |
| `created_at` | text | 创建时间 |
| `updated_at` | text | 更新时间 |
| `deleted_at` | text nullable | 软删除时间 |

索引：

- `idx_reminders_task(task_id)`
- `idx_reminders_due(remind_at, is_triggered, deleted_at)`

### 3.3 `recurrence_rules`

任务重复规则。V0 只支持基础规则。

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | text | 主键，UUID |
| `task_id` | text | 关联 `tasks.id` |
| `type` | text | `none` / `daily` / `workdays` / `weekly` |
| `created_at` | text | 创建时间 |
| `updated_at` | text | 更新时间 |
| `deleted_at` | text nullable | 软删除时间 |

V0 暂不支持复杂 RRULE。

### 3.4 `notes`

每日便签。

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | text | 主键，UUID |
| `date` | text | 所属日期，格式 `YYYY-MM-DD` |
| `content` | text | 纯文本内容 |
| `created_at` | text | 创建时间 |
| `updated_at` | text | 更新时间 |
| `deleted_at` | text nullable | 软删除时间 |

约束：

- V0 每天最多一条便签。
- 可用唯一索引约束 `date` 和 `deleted_at` 的组合策略，具体实现按 SQLite 限制处理。

### 3.5 `calendar_days`

农历、节气、节假日、调休数据。

| 字段 | 类型 | 说明 |
|---|---|---|
| `date` | text | 主键，格式 `YYYY-MM-DD` |
| `lunar_label` | text | 农历展示，如 `二十` |
| `solar_term` | text nullable | 节气，如 `立夏` |
| `holiday_name` | text nullable | 节假日名称，如 `劳动节` |
| `workday_type` | text | `normal` / `holiday` / `adjusted_workday` |
| `source_version` | text | 数据包版本 |

### 3.6 `settings`

应用设置。

| 字段 | 类型 | 说明 |
|---|---|---|
| `key` | text | 主键 |
| `value` | text | JSON 字符串或普通字符串 |
| `updated_at` | text | 更新时间 |

建议 key：

- `window.opacity`
- `window.always_on_top`
- `window.close_to_tray`
- `app.autostart`
- `ui.theme`
- `ui.visual_mode`

## 4. 查询场景

### 4.1 查询某天视图

输入：

- `date = YYYY-MM-DD`

需要读取：

- `calendar_days` 当前日期元信息。
- `tasks` 当前日期未删除任务。
- `reminders` 当前日期关联提醒。
- `notes` 当前日期便签。

### 4.2 查询提醒时间线

输入：

- `date = YYYY-MM-DD`

逻辑：

- 查询该日期所有任务。
- 关联未删除提醒。
- 按 `remind_at` 排序。

### 4.3 启动时恢复提醒

逻辑：

- 查询未删除、未触发、未完成任务的提醒。
- `remind_at >= now`：注册未来提醒。
- `remind_at < now`：进入错过提醒补偿。

## 5. 数据迁移

从 V0 开始保留迁移记录。

建议表：

### `schema_migrations`

| 字段 | 类型 | 说明 |
|---|---|---|
| `version` | integer | 迁移版本 |
| `name` | text | 迁移名称 |
| `applied_at` | text | 应用时间 |

## 6. V0 不建的表

V0 不创建：

- `users`
- `accounts`
- `sync_jobs`
- `external_calendars`
- `meeting_minutes`
- `team_spaces`

原因：这些属于账号、同步、外部集成和团队协作范围，会增加同步冲突和权限复杂度，不服务 V0 核心验证。

## 7. JSON 导出与备份

V0 先不引入文件选择器，导出和备份默认写入应用数据目录：

- `exports/calendar-list-export-<timestamp>.json`
- `backups/calendar-list-backup-<timestamp>.json`

文件结构：

```json
{
  "schema_version": 1,
  "exported_at": "unix timestamp string",
  "app": "desktop-calendar-list",
  "data": {
    "tasks": [],
    "notes": [],
    "settings": []
  }
}
```

当前只做导出和手动备份；JSON 导入与自动备份后续再做。

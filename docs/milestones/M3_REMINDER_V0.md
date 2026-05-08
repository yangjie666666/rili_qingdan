# M3：提醒 V0

> 状态：已完成  
> 阶段类型：本地提醒可信基础  

## 1. 阶段目标

让每条待办可以独立设置提醒，并在应用运行或关闭到托盘时发送 Windows 通知。

## 2. 已完成内容

- 接入 Tauri notification 插件。
- `tasks` 增加 `reminder_at` 和 `reminded_at`。
- 提醒设置绑定单条任务。
- 每 30 秒扫描到点提醒。
- 通知发送成功后写回 `remindedAt`，避免重复提醒。
- 修改提醒后清空 `remindedAt`，允许重新提醒。
- 支持错过提醒补发。
- 支持应用内“稍后 10 分钟”。
- 提醒面板展示通知权限和调度状态。

## 3. 关键产物

- `src/services/reminderScheduler.ts`
- `src/services/taskStats.ts`
- `src/App.tsx`
- `src-tauri/src/lib.rs`
- `src-tauri/capabilities/default.json`
- `.codex/plan/提醒系统V0.md`

## 4. 验收标准

- 单条任务可设置独立提醒日期和时间。
- 多条任务提醒不会互相覆盖。
- 到点可发送系统通知。
- 已完成任务不再触发提醒。
- 修改提醒后可以再次触发。
- 关闭到托盘后提醒仍可触发。

## 5. 已知限制

- 没有 Windows Toast 操作按钮。
- “稍后提醒”只在应用内提醒面板提供。
- 退出应用后不会提醒。
- 重复任务仍是 UI 标签，没有生成下一次提醒。
- 睡眠恢复只依赖应用重新检查，不是系统级唤醒。

## 6. 下一阶段

进入 M4：数据安全 V0。

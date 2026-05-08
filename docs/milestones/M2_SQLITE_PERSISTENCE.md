# M2：SQLite 本地持久化

> 状态：已完成  
> 阶段类型：本地数据可信基础  

## 1. 阶段目标

让待办、便签和设置从前端状态进入本地 SQLite，解决重启后数据丢失问题。

## 2. 已完成内容

- 使用 Rust 侧 `rusqlite` bundled 依赖。
- 创建 `calendar-list.db`。
- 创建 `schema_migrations`、`tasks`、`notes`、`settings`。
- 实现启动加载应用数据。
- 实现按日期保存 tasks。
- 实现每日 notes 保存。
- 实现 settings 保存和恢复。

## 3. 关键产物

- `DATA_MODEL.md`
- `src-tauri/src/lib.rs`
- `src/services/localStorageService.ts`
- `.codex/plan/SQLite本地持久化.md`

## 4. 验收标准

- 新增待办后重启仍存在。
- 完成、删除、编辑任务后重启状态正确。
- 每日便签重启后不丢。
- 透明度、视觉模式、关闭到托盘等设置可恢复。

## 5. 剩余风险

- 当前仍未拆独立 repository 层。
- 复杂提醒和重复规则暂未拆成独立表。
- SQLite 迁移策略需要在后续 schema 变更中持续验证。

## 6. 下一阶段

进入 M3：提醒 V0。

# M4：数据安全 V0

> 状态：已完成  
> 阶段类型：数据可带走与备份基础  

## 1. 阶段目标

让用户知道数据在哪里，并能把本地数据导出或手动备份。

## 2. 已完成内容

- 设置面板新增数据安全区。
- 支持 JSON 导出。
- 支持手动创建备份。
- 支持展示应用数据目录。
- 导出结构包含 `schema_version`、`exported_at`、`app` 和 `data`。

## 3. 关键产物

- `src-tauri/src/lib.rs`
- `src/services/localStorageService.ts`
- `src/App.tsx`
- `src/styles.css`
- `DATA_MODEL.md`
- `.codex/plan/数据安全V0.md`

## 4. 验收标准

- 点击导出 JSON 后生成文件。
- 点击创建备份后生成文件。
- 用户可以看到数据目录。
- 导出内容包含 tasks、notes、settings。

## 5. 已知限制

- 没有文件选择器。
- 导出和备份路径固定在应用数据目录。
- 没有 JSON 导入。
- 没有自动备份。

## 6. 下一阶段

进入 M5：桌面融合 V0.1。

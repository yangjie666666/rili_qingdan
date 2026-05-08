# AGENTS.md

## 项目状态

当前项目是“日历清单”的 Windows 桌面原型：

- 技术栈：React + TypeScript + Vite + Tauri v2。
- 当前阶段：V0 正式开发早期，可运行 Tauri 桌面版本。
- 仍不是可发布产品。
- V0 产品结构以 `V0_PRODUCT_STRUCTURE_FREEZE.md` 为准。
- SQLite 本地持久化已覆盖 tasks / notes / settings。
- 提醒 V0 已覆盖 `reminderAt` / `remindedAt`、本地轮询调度和 Tauri notification。

## 文档优先级

后续接手时按这个顺序读：

1. `DOCS_INDEX.md`：文档分类、阅读顺序和事实来源。
2. `V0_PRODUCT_STRUCTURE_FREEZE.md`：当前产品边界和下一步。
3. `DEVELOPMENT_MILESTONES.md`：当前开发里程碑、完成状态和阶段验收。
4. `DEVELOPMENT_WORKFLOW.md`：开发流程、验收矩阵和阶段推进规则。
5. `docs/design/DESIGN_QUALITY_PRINCIPLES.md`：设计感、高级感、易用性的质量门禁。
6. `docs/design/DESIGN_STYLE_DIRECTIONS.md`：产品级设计风格方向，不等同于换色主题。
7. `docs/design/THEME_SYSTEM_V0.md`：多主题系统范围、主题设计原则和验收标准。
8. `DATA_MODEL.md`：SQLite 表结构。
9. `TECH_DESIGN.md`：技术设计和阶段拆分。
10. `V0_PRD.md`：需求背景和完整需求池。
11. `PRD.md`：早期历史背景，不作为最新基准。

## 当前明确冻结的能力

以下能力不要继续作为 V0 主线推进：

- WorkerW / Progman 桌面嵌入。
- 账号、云同步。
- 钉钉、Outlook、Google 日历接入。
- AI 会议纪要。
- 富文本便签。
- 多屏实例同步。

## 当前已知工程事实

- `src-tauri/tauri.conf.json` 已配置无边框透明窗口。
- `src-tauri/capabilities/default.json` 已存在基础窗口和托盘权限。
- `src-tauri/src/main.rs` 已设置 Windows GUI 子系统，避免 debug exe 弹黑色控制台窗口。
- `vite.config.ts` 必须保留 `base: "./"`，否则 Tauri build 加载本地前端资源时会因为 `/assets/...` 绝对路径导致黑屏。
- `src-tauri/tauri.conf.json` 当前 `transparent: false`，这是为了规避 WebView2 透明窗口黑屏；不要在未验证前改回 true。
- `src/services/windowService.ts` 封装了窗口置顶、尺寸、快捷键、托盘相关前端服务。
- 当前 Todo / Note / Settings 已接入 SQLite。
- Reminder V0 仍使用 `tasks.reminder_at` / `tasks.reminded_at` 阶段字段，已进入本地轮询调度和 Windows Toast 通知；尚未拆独立提醒表。
- 默认收起态是桌面小组件，不是缩小版月历：今日焦点最多展示 2 条任务，完成项需要同步弱化和删除线，月历只作为一周预览。
- “固定到桌面/桌面嵌入”入口已从主界面、设置面板、托盘菜单和 Tauri invoke handler 移除，避免用户进入不可恢复状态。

## 常用命令

前端构建：

```bash
npm run build
```

Rust 检查：

```powershell
$env:Path="$env:USERPROFILE/.cargo/bin;$env:Path"
cd "D:/AI_project/日历清单/src-tauri"
cargo check
```

debug 桌面构建：

```powershell
cd "D:/AI_project/日历清单"
Get-Process -Name "desktop-calendar-list" -ErrorAction SilentlyContinue | Stop-Process -Force
$env:Path="$env:USERPROFILE/.cargo/bin;$env:Path"
npm run tauri -- build --debug
```

## 本机环境注意

- 当前工作区不是 Git 仓库，不要执行 git 提交、分支、reset 等操作。
- `rg.exe` 在当前 Codex WindowsApps 路径曾出现 access denied，搜索可用 PowerShell `Get-ChildItem` / `Select-String` 兜底。
- `npm run tauri -- build --debug` 前需要停止正在运行的 `desktop-calendar-list.exe`，否则 exe 被锁定会构建失败。
- `cargo fmt` 可能因为缺少 rustfmt 失败；只做检查时优先使用 `cargo check`。

## 开发原则

- 下一阶段优先处理桌面融合 V0.1，不扩大产品范围。
- 设计感、高级感、易用性是核心竞争力，涉及界面变更时必须过设计质量门禁。
- 设计风格是上层产品气质，不等于主题换色；主题令牌只能服务已选定的设计风格。
- 多主题属于设计体验基线，优先做少量高质量主题和主题令牌，不做主题商店。
- 数据能力已覆盖 tasks / notes / settings，再处理 reminders。
- 所有系统级能力必须有可恢复入口，避免用户陷入不可退出状态。
- 不在用户界面暴露 SQLite、WorkerW、Progman 等工程术语。

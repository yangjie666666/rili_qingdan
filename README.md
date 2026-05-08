# 日历清单

桌面日历清单是一个本地优先的 Windows 桌面效率工具，目标是把日历、待办、提醒和便签做成可长期常驻桌面的轻量信息层。

当前项目状态：

> V0 正式开发早期：可运行 Tauri 桌面版本，已具备本地存储、提醒调度和基础桌面能力，但仍未达到可发布标准。

产品结构已经冻结在 `V0_PRODUCT_STRUCTURE_FREEZE.md`。当前开发应继续补齐 V0 发布前的可靠性能力，而不是扩展账号、云同步、钉钉或会议纪要。

## 当前能力

- React + TypeScript + Vite 前端应用。
- Tauri v2 桌面壳。
- 月历视图、日期选择、日期清单浮层。
- 待办新增、编辑、删除、完成。
- 每条待办独立提醒 UI、`reminderAt` / `remindedAt` 状态和本地调度。
- 当日纯文本便签 UI。
- 透明/低干扰/极简视觉模式。
- 多主题基线：桌面玻璃、纸感日程、夜间沉静，主题设置可持久化。
- 置顶、托盘、快捷键、只看穿透、桌面常驻安全模式。
- 默认桌面小组件收起态：今日焦点最多展示 2 条待办，完成态同步弱化，月历降级为一周预览。
- SQLite 已接入：`tasks`、`notes`、`settings` 本地表和读写命令。
- Tauri notification 插件已接入，关闭到托盘后仍可发送到点提醒。
- 设置面板已提供 JSON 导出、手动备份和数据目录展示。
- Tauri 构建使用 Vite `base: "./"`，避免本地资源路径加载失败导致黑屏。

## 还不是产品的原因

- 通知动作按钮、稍后提醒、睡眠补偿和安装包身份通知尚未完成。
- 节假日、农历、调休数据源未产品化。
- JSON 导入、自动备份、安装包发布未完成。
- WorkerW / Progman 桌面嵌入已冻结为实验项，不进入 V0 验收。
- “固定到桌面/桌面嵌入”入口已从产品界面移除。
- 原生透明窗口已暂时关闭，优先保证 WebView2 稳定渲染；桌面融合后续通过安全方案重新设计。

## 文档入口

| 文件 | 用途 |
|---|---|
| `DOCS_INDEX.md` | 文档分类、阅读顺序和事实来源 |
| `V0_PRODUCT_STRUCTURE_FREEZE.md` | V0 产品结构和功能边界的当前基准 |
| `DEVELOPMENT_MILESTONES.md` | 当前开发里程碑、完成状态和阶段验收 |
| `DEVELOPMENT_WORKFLOW.md` | 开发流程、验收矩阵和阶段推进规则 |
| `docs/design/DESIGN_QUALITY_PRINCIPLES.md` | 设计感、高级感、易用性的质量门禁 |
| `docs/design/DESIGN_STYLE_DIRECTIONS.md` | 产品级设计风格方向，不等同于换色主题 |
| `docs/design/THEME_SYSTEM_V0.md` | 多主题系统范围、主题设计原则和验收标准 |
| `V0_PRD.md` | V0 需求背景与完整需求池 |
| `DATA_MODEL.md` | SQLite 数据模型基准 |
| `TECH_DESIGN.md` | 技术架构、桌面能力和开发阶段 |
| `DESKTOP_INTEGRATION_PRD.md` | 桌面融合模式、状态机、失败回退和验收用例 |
| `PRD.md` | 早期 PRD，保留作历史背景 |

## 开发命令

```bash
npm install
npm run build
```

Tauri / Rust 检查：

```powershell
$env:Path="$env:USERPROFILE/.cargo/bin;$env:Path"
cd "D:/AI_project/日历清单/src-tauri"
cargo check
```

构建 debug 桌面应用：

```powershell
cd "D:/AI_project/日历清单"
Get-Process -Name "desktop-calendar-list" -ErrorAction SilentlyContinue | Stop-Process -Force
$env:Path="$env:USERPROFILE/.cargo/bin;$env:Path"
npm run tauri -- build --debug
```

启动 debug 应用：

```powershell
Start-Process -FilePath "D:/AI_project/日历清单/src-tauri/target/debug/desktop-calendar-list.exe"
```

## 下一步

正式开发下一阶段：

> 桌面融合 V0.1：桌面常驻显示、只看模式恢复、退出清理、小尺寸自适应和真实桌面视觉验收。

当前进度以 `DEVELOPMENT_MILESTONES.md` 为准。
界面设计质量以 `docs/design/DESIGN_QUALITY_PRINCIPLES.md` 为准。

本阶段不做：

- 账号
- 云同步
- 钉钉 / 外部日历
- WorkerW / Progman 真桌面嵌入
- 复杂提醒调度继续扩展
- 富文本便签

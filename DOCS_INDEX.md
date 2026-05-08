# 日历清单文档索引

> 状态：文档分类入口  
> 日期：2026-05-08  

## 1. 文档分层

项目文档按用途分为六类。后续新增文档必须先归类，再决定放置位置。

| 分类 | 说明 | 当前文档 |
|---|---|---|
| 入口与接手 | 给新开发者或 AI 快速理解项目 | `README.md`、`AGENTS.md`、`DOCS_INDEX.md` |
| 产品定义 | 决定做什么、不做什么、为什么做 | `V0_PRODUCT_STRUCTURE_FREEZE.md`、`V0_PRD.md`、`PRD.md` |
| 设计体验 | 决定产品是否好看、高级、易用、融入桌面 | `docs/design/DESIGN_QUALITY_PRINCIPLES.md`、`docs/design/DESIGN_STYLE_DIRECTIONS.md`、`docs/design/THEME_SYSTEM_V0.md`、`DESKTOP_INTEGRATION_PRD.md` |
| 开发管理 | 决定做到哪、怎么开发、怎么验收 | `DEVELOPMENT_MILESTONES.md`、`DEVELOPMENT_WORKFLOW.md`、`docs/milestones/*` |
| 技术实现 | 决定系统如何实现 | `TECH_DESIGN.md`、`DATA_MODEL.md` |
| 历史记录 | 保留阶段任务、原型截图和历史上下文 | `.codex/plan/*`、`desktop-calendar-mvp-*.png`、`react-v*.png` |

## 2. 必读顺序

后续接手项目时按以下顺序阅读：

1. `README.md`
2. `V0_PRODUCT_STRUCTURE_FREEZE.md`
3. `DEVELOPMENT_MILESTONES.md`
4. `DEVELOPMENT_WORKFLOW.md`
5. `docs/design/DESIGN_QUALITY_PRINCIPLES.md`
6. `docs/design/DESIGN_STYLE_DIRECTIONS.md`
7. `docs/design/THEME_SYSTEM_V0.md`
8. `TECH_DESIGN.md`
9. `DATA_MODEL.md`
10. 当前任务相关专项 PRD 或里程碑文档

## 3. 当前事实来源

| 问题 | 看哪个文档 |
|---|---|
| 当前产品定位是什么 | `V0_PRODUCT_STRUCTURE_FREEZE.md` |
| 当前开发到哪了 | `DEVELOPMENT_MILESTONES.md` |
| 当前怎么开发 | `DEVELOPMENT_WORKFLOW.md` |
| 设计质量怎么判断 | `docs/design/DESIGN_QUALITY_PRINCIPLES.md` |
| 设计风格怎么选 | `docs/design/DESIGN_STYLE_DIRECTIONS.md` |
| 多主题怎么设计 | `docs/design/THEME_SYSTEM_V0.md` |
| 数据怎么存 | `DATA_MODEL.md` |
| 技术怎么实现 | `TECH_DESIGN.md` |
| 桌面融合怎么验收 | `DESKTOP_INTEGRATION_PRD.md` |

## 4. 维护规则

- `README.md` 只做入口，不承载详细状态。
- `DEVELOPMENT_MILESTONES.md` 是唯一里程碑状态源。
- `docs/design/DESIGN_QUALITY_PRINCIPLES.md` 是设计质量门禁来源。
- `docs/design/DESIGN_STYLE_DIRECTIONS.md` 是产品级设计风格方向来源。
- `docs/design/THEME_SYSTEM_V0.md` 是多主题需求和主题范围来源。
- `.codex/plan/*` 是历史任务记录，不作为当前事实来源。
- 历史截图保留，但不用于判断当前产品能力。

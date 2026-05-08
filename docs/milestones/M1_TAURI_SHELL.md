# M1：Tauri 桌面壳基础

> 状态：已完成  
> 阶段类型：桌面工程基础  

## 1. 阶段目标

建立可运行的 Windows 桌面应用基础，让 React 原型进入 Tauri 桌面环境。

## 2. 已完成内容

- 初始化 React + TypeScript + Vite + Tauri v2 工程。
- 实现可运行桌面窗口。
- 配置无系统控制台黑窗的 Windows GUI 子系统。
- 接入托盘、关闭到托盘、快捷键基础能力。
- 保留 `vite.config.ts` 的 `base: "./"`，避免 Tauri 构建后本地资源黑屏。
- 为 WebView2 稳定性暂时关闭原生透明窗口。

## 3. 关键产物

- `package.json`
- `vite.config.ts`
- `src-tauri/tauri.conf.json`
- `src-tauri/src/main.rs`
- `src-tauri/src/lib.rs`
- `src/services/windowService.ts`
- `.codex/plan/Tauri工程初始化.md`
- `.codex/plan/阶段1无边框透明窗口.md`
- `.codex/plan/阶段2只看交互模式.md`

## 4. 验收标准

- `npm run build` 通过。
- `cargo check` 通过。
- `npm run tauri -- build --debug` 通过。
- debug 桌面应用可启动。
- 关闭窗口不会直接丢失后台提醒进程。

## 5. 剩余风险

- 原生透明窗口在部分 WebView2 环境可能黑屏。
- 桌面窗口行为必须在真实 Windows 桌面中继续验收。

## 6. 下一阶段

进入 M2：SQLite 本地持久化。

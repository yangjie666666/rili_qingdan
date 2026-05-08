import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import { register, unregister } from "@tauri-apps/plugin-global-shortcut";

export const TOGGLE_INTERACTION_SHORTCUT = "CommandOrControl+Shift+P";
export const QUICK_ADD_SHORTCUT = "CommandOrControl+Shift+N";

export interface InteractionModePayload {
  interactive: boolean;
}

export function isTauriRuntime(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

export async function prepareWidgetWindow(): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }

  const window = getCurrentWindow();
  await window.setMinSize(new LogicalSize(360, 340));
  await window.setSize(new LogicalSize(620, 420));
  return true;
}

export async function setWidgetWindowExpanded(expanded: boolean): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }

  const window = getCurrentWindow();
  await window.setSize(expanded ? new LogicalSize(780, 760) : new LogicalSize(620, 420));
  return true;
}

export async function setWindowPinned(pinned: boolean): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }

  await getCurrentWindow().setAlwaysOnTop(pinned);
  return true;
}

export async function getWindowPinned(): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }

  return getCurrentWindow().isAlwaysOnTop();
}

export async function getDesktopResidentMode(): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }

  return invoke<boolean>("get_desktop_resident_mode");
}

export async function setDesktopResidentMode(enabled: boolean): Promise<boolean> {
  if (!isTauriRuntime()) {
    return enabled;
  }

  return invoke<boolean>("set_desktop_resident_mode", { enabled });
}

export async function restoreSafeMode(): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await invoke("restore_safe_mode");
}

export async function startWindowDrag(): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await getCurrentWindow().startDragging();
}

export async function getInteractionMode(): Promise<boolean> {
  if (!isTauriRuntime()) {
    return true;
  }

  return invoke<boolean>("get_interaction_mode");
}

export async function setInteractionMode(interactive: boolean): Promise<boolean> {
  if (!isTauriRuntime()) {
    return interactive;
  }

  return invoke<boolean>("set_interaction_mode", { interactive });
}

export async function toggleInteractionMode(): Promise<boolean> {
  if (!isTauriRuntime()) {
    return true;
  }

  return invoke<boolean>("toggle_interaction_mode");
}

export async function subscribeInteractionMode(
  handler: (interactive: boolean) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) {
    return () => undefined;
  }

  return listen<InteractionModePayload>("interaction-mode-changed", (event) => {
    handler(event.payload.interactive);
  });
}

export async function subscribeQuickAdd(handler: () => void): Promise<() => void> {
  if (!isTauriRuntime()) {
    return () => undefined;
  }

  return listen("quick-add-requested", handler);
}

export async function registerWindowShortcuts(handlers: {
  onToggleInteraction: (interactive: boolean) => void;
  onQuickAdd: () => void;
}): Promise<() => Promise<void>> {
  if (!isTauriRuntime()) {
    return async () => undefined;
  }

  await unregister([TOGGLE_INTERACTION_SHORTCUT, QUICK_ADD_SHORTCUT]).catch(() => undefined);
  await register([TOGGLE_INTERACTION_SHORTCUT, QUICK_ADD_SHORTCUT], async (event) => {
    if (event.state !== "Pressed") return;

    if (event.shortcut === TOGGLE_INTERACTION_SHORTCUT) {
      const interactive = await toggleInteractionMode();
      handlers.onToggleInteraction(interactive);
      return;
    }

    if (event.shortcut === QUICK_ADD_SHORTCUT) {
      await setInteractionMode(true);
      handlers.onToggleInteraction(true);
      handlers.onQuickAdd();
    }
  });

  return async () => {
    await unregister([TOGGLE_INTERACTION_SHORTCUT, QUICK_ADD_SHORTCUT]).catch(() => undefined);
  };
}

use std::sync::Mutex;

use rusqlite::{params, Connection};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, WindowEvent,
};

struct InteractionModeState {
    interactive: Mutex<bool>,
}

struct WindowModeState {
    desktop_resident: Mutex<bool>,
}

#[derive(Clone, serde::Deserialize, serde::Serialize)]
struct TaskRecord {
    id: String,
    date: String,
    title: String,
    time: String,
    #[serde(rename = "reminderAt")]
    reminder_at: Option<String>,
    #[serde(rename = "remindedAt")]
    reminded_at: Option<String>,
    done: bool,
    repeat: Option<String>,
}

#[derive(Clone, serde::Deserialize, serde::Serialize)]
struct NoteRecord {
    date: String,
    content: String,
}

#[derive(Clone, serde::Deserialize, serde::Serialize)]
struct SettingRecord {
    key: String,
    value: String,
}

#[derive(Clone, serde::Serialize)]
struct AppDataPayload {
    tasks: Vec<TaskRecord>,
    notes: Vec<NoteRecord>,
    settings: Vec<SettingRecord>,
}

#[derive(Clone, serde::Serialize)]
struct DataFilePayload {
    schema_version: u8,
    exported_at: String,
    app: String,
    data: AppDataPayload,
}

#[derive(Clone, serde::Serialize)]
struct DataFileResult {
    path: String,
}

#[derive(Clone, serde::Serialize)]
struct InteractionModePayload {
    interactive: bool,
}

#[derive(Clone, serde::Serialize)]
struct DesktopResidentPayload {
    enabled: bool,
}

fn now_string() -> String {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}

fn timestamp_for_file() -> String {
    now_string()
}

fn database_path(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|error| error.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
    Ok(dir.join("calendar-list.db"))
}

fn app_data_path(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|error| error.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
    Ok(dir)
}

fn open_database(app: &AppHandle) -> Result<Connection, String> {
    let connection = Connection::open(database_path(app)?).map_err(|error| error.to_string())?;
    initialize_database(&connection)?;
    Ok(connection)
}

fn initialize_database(connection: &Connection) -> Result<(), String> {
    connection
        .execute_batch(
            r#"
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS schema_migrations (
              version INTEGER PRIMARY KEY,
              name TEXT NOT NULL,
              applied_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tasks (
              id TEXT PRIMARY KEY,
              date TEXT NOT NULL,
              title TEXT NOT NULL,
              time TEXT NOT NULL DEFAULT '无提醒',
              reminder_at TEXT,
              reminded_at TEXT,
              is_done INTEGER NOT NULL DEFAULT 0,
              repeat TEXT,
              sort_order INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL,
              completed_at TEXT,
              deleted_at TEXT
            );

            CREATE INDEX IF NOT EXISTS idx_tasks_date_deleted ON tasks(date, deleted_at);
            CREATE INDEX IF NOT EXISTS idx_tasks_done ON tasks(is_done);

            CREATE TABLE IF NOT EXISTS notes (
              date TEXT PRIMARY KEY,
              content TEXT NOT NULL,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL,
              deleted_at TEXT
            );

            CREATE TABLE IF NOT EXISTS settings (
              key TEXT PRIMARY KEY,
              value TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );

            INSERT OR IGNORE INTO schema_migrations (version, name, applied_at)
            VALUES (1, 'initial_local_storage', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
            "#,
        )
        .map_err(|error| error.to_string())?;

    let has_reminded_at = connection
        .prepare("PRAGMA table_info(tasks)")
        .and_then(|mut statement| {
            let rows = statement.query_map([], |row| row.get::<_, String>(1))?;
            let columns = rows.collect::<Result<Vec<_>, _>>()?;
            Ok(columns.iter().any(|column| column == "reminded_at"))
        })
        .map_err(|error| error.to_string())?;

    if !has_reminded_at {
        connection
            .execute("ALTER TABLE tasks ADD COLUMN reminded_at TEXT", [])
            .map_err(|error| error.to_string())?;
        connection
            .execute(
                "INSERT OR IGNORE INTO schema_migrations (version, name, applied_at) VALUES (2, 'add_task_reminded_at', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
                [],
            )
            .map_err(|error| error.to_string())?;
    }

    Ok(())
}

#[tauri::command]
fn load_app_data(app: AppHandle) -> Result<AppDataPayload, String> {
    let connection = open_database(&app)?;

    let tasks = {
        let mut statement = connection
            .prepare(
                r#"
                SELECT id, date, title, time, reminder_at, reminded_at, is_done, repeat
                FROM tasks
                WHERE deleted_at IS NULL
                ORDER BY date ASC, sort_order ASC, created_at ASC
                "#,
            )
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map([], |row| {
                Ok(TaskRecord {
                    id: row.get(0)?,
                    date: row.get(1)?,
                    title: row.get(2)?,
                    time: row.get(3)?,
                    reminder_at: row.get(4)?,
                    reminded_at: row.get(5)?,
                    done: row.get::<_, i64>(6)? == 1,
                    repeat: row.get(7)?,
                })
            })
            .map_err(|error| error.to_string())?;

        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|error| error.to_string())?
    };

    let notes = {
        let mut statement = connection
            .prepare(
                r#"
                SELECT date, content
                FROM notes
                WHERE deleted_at IS NULL
                ORDER BY date ASC
                "#,
            )
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map([], |row| {
                Ok(NoteRecord {
                    date: row.get(0)?,
                    content: row.get(1)?,
                })
            })
            .map_err(|error| error.to_string())?;

        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|error| error.to_string())?
    };

    let settings = {
        let mut statement = connection
            .prepare("SELECT key, value FROM settings ORDER BY key ASC")
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map([], |row| {
                Ok(SettingRecord {
                    key: row.get(0)?,
                    value: row.get(1)?,
                })
            })
            .map_err(|error| error.to_string())?;

        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|error| error.to_string())?
    };

    Ok(AppDataPayload {
        tasks,
        notes,
        settings,
    })
}

fn write_data_file(app: AppHandle, folder_name: &str, prefix: &str) -> Result<DataFileResult, String> {
    let data = load_app_data(app.clone())?;
    let root = app_data_path(&app)?;
    let dir = root.join(folder_name);
    std::fs::create_dir_all(&dir).map_err(|error| error.to_string())?;

    let file_name = format!("{prefix}-{}.json", timestamp_for_file());
    let path = dir.join(file_name);
    let payload = DataFilePayload {
        schema_version: 1,
        exported_at: now_string(),
        app: "desktop-calendar-list".to_string(),
        data,
    };
    let content = serde_json::to_string_pretty(&payload).map_err(|error| error.to_string())?;
    std::fs::write(&path, content).map_err(|error| error.to_string())?;

    Ok(DataFileResult {
        path: path.display().to_string(),
    })
}

#[tauri::command]
fn export_app_data(app: AppHandle) -> Result<DataFileResult, String> {
    write_data_file(app, "exports", "calendar-list-export")
}

#[tauri::command]
fn create_data_backup(app: AppHandle) -> Result<DataFileResult, String> {
    write_data_file(app, "backups", "calendar-list-backup")
}

#[tauri::command]
fn get_data_location(app: AppHandle) -> Result<DataFileResult, String> {
    Ok(DataFileResult {
        path: app_data_path(&app)?.display().to_string(),
    })
}

#[tauri::command]
fn save_tasks_for_date(app: AppHandle, date: String, tasks: Vec<TaskRecord>) -> Result<(), String> {
    let mut connection = open_database(&app)?;
    let transaction = connection.transaction().map_err(|error| error.to_string())?;
    let now = now_string();

    transaction
        .execute(
            "UPDATE tasks SET deleted_at = ?1, updated_at = ?1 WHERE date = ?2 AND deleted_at IS NULL",
            params![now, date],
        )
        .map_err(|error| error.to_string())?;

    for (index, task) in tasks.iter().enumerate() {
        let completed_at = if task.done { Some(now.as_str()) } else { None };
        transaction
            .execute(
                r#"
                INSERT INTO tasks (
                  id, date, title, time, reminder_at, reminded_at, is_done, repeat, sort_order,
                  created_at, updated_at, completed_at, deleted_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, ?11, NULL)
                ON CONFLICT(id) DO UPDATE SET
                  date = excluded.date,
                  title = excluded.title,
                  time = excluded.time,
                  reminder_at = excluded.reminder_at,
                  reminded_at = excluded.reminded_at,
                  is_done = excluded.is_done,
                  repeat = excluded.repeat,
                  sort_order = excluded.sort_order,
                  updated_at = excluded.updated_at,
                  completed_at = excluded.completed_at,
                  deleted_at = NULL
                "#,
                params![
                    task.id,
                    task.date,
                    task.title,
                    task.time,
                    task.reminder_at,
                    task.reminded_at,
                    if task.done { 1 } else { 0 },
                    task.repeat,
                    index as i64,
                    now,
                    completed_at,
                ],
            )
            .map_err(|error| error.to_string())?;
    }

    transaction.commit().map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
fn save_note(app: AppHandle, date: String, content: String) -> Result<(), String> {
    let connection = open_database(&app)?;
    let now = now_string();
    connection
        .execute(
            r#"
            INSERT INTO notes (date, content, created_at, updated_at, deleted_at)
            VALUES (?1, ?2, ?3, ?3, NULL)
            ON CONFLICT(date) DO UPDATE SET
              content = excluded.content,
              updated_at = excluded.updated_at,
              deleted_at = NULL
            "#,
            params![date, content, now],
        )
        .map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
fn save_setting(app: AppHandle, key: String, value: String) -> Result<(), String> {
    let connection = open_database(&app)?;
    let now = now_string();
    connection
        .execute(
            r#"
            INSERT INTO settings (key, value, updated_at)
            VALUES (?1, ?2, ?3)
            ON CONFLICT(key) DO UPDATE SET
              value = excluded.value,
              updated_at = excluded.updated_at
            "#,
            params![key, value, now],
        )
        .map_err(|error| error.to_string())?;
    Ok(())
}

fn apply_interaction_mode(app: &AppHandle, interactive: bool) -> Result<(), String> {
    let window = app
        .get_webview_window("main")
        .ok_or_else(|| "main window not found".to_string())?;

    window
        .set_ignore_cursor_events(false)
        .map_err(|error| error.to_string())?;

    if interactive {
        window.show().map_err(|error| error.to_string())?;
        window.set_focus().map_err(|error| error.to_string())?;
    }

    window
        .emit(
            "interaction-mode-changed",
            InteractionModePayload { interactive },
        )
        .map_err(|error| error.to_string())?;

    Ok(())
}

fn apply_desktop_resident_mode(app: &AppHandle, enabled: bool) -> Result<(), String> {
    let window = app
        .get_webview_window("main")
        .ok_or_else(|| "main window not found".to_string())?;

    window
        .set_ignore_cursor_events(false)
        .map_err(|error| error.to_string())?;
    if enabled {
        window
            .set_always_on_top(false)
            .map_err(|error| error.to_string())?;
    }
    window
        .emit("desktop-resident-changed", DesktopResidentPayload { enabled })
        .map_err(|error| error.to_string())?;

    Ok(())
}

fn restore_safe_window_state(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_ignore_cursor_events(false);
        let _ = window.set_always_on_top(false);
        let _ = window.emit(
            "interaction-mode-changed",
            InteractionModePayload { interactive: true },
        );
    }

    if let Some(state) = app.try_state::<InteractionModeState>() {
        if let Ok(mut current) = state.interactive.lock() {
            *current = true;
        }
    }
}

fn set_interactive_state(
    app: &AppHandle,
    state: &tauri::State<'_, InteractionModeState>,
    interactive: bool,
) -> Result<bool, String> {
    {
        let mut current = state.interactive.lock().map_err(|error| error.to_string())?;
        *current = interactive;
    }

    apply_interaction_mode(app, interactive)?;
    Ok(interactive)
}

#[tauri::command]
fn get_interaction_mode(state: tauri::State<'_, InteractionModeState>) -> Result<bool, String> {
    let current = state.interactive.lock().map_err(|error| error.to_string())?;
    Ok(*current)
}

#[tauri::command]
fn set_interaction_mode(
    app: AppHandle,
    state: tauri::State<'_, InteractionModeState>,
    interactive: bool,
) -> Result<bool, String> {
    set_interactive_state(&app, &state, interactive)
}

#[tauri::command]
fn toggle_interaction_mode(
    app: AppHandle,
    state: tauri::State<'_, InteractionModeState>,
) -> Result<bool, String> {
    let next = {
        let current = state.interactive.lock().map_err(|error| error.to_string())?;
        !*current
    };

    set_interactive_state(&app, &state, next)
}

#[tauri::command]
fn get_desktop_resident_mode(state: tauri::State<'_, WindowModeState>) -> Result<bool, String> {
    let current = state
        .desktop_resident
        .lock()
        .map_err(|error| error.to_string())?;
    Ok(*current)
}

#[tauri::command]
fn set_desktop_resident_mode(
    app: AppHandle,
    state: tauri::State<'_, WindowModeState>,
    enabled: bool,
) -> Result<bool, String> {
    {
        let mut current = state
            .desktop_resident
            .lock()
            .map_err(|error| error.to_string())?;
        *current = enabled;
    }

    apply_desktop_resident_mode(&app, enabled)?;
    Ok(enabled)
}

#[tauri::command]
fn restore_safe_mode(app: AppHandle) -> Result<(), String> {
    restore_safe_window_state(&app);
    Ok(())
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "显示窗口", true, None::<&str>)?;
    let toggle_mode = MenuItem::with_id(
        app,
        "toggle_interaction_mode",
        "切换只看/交互模式",
        true,
        Some("Ctrl+Shift+P"),
    )?;
    let quick_add = MenuItem::with_id(
        app,
        "quick_add",
        "快速添加",
        true,
        Some("Ctrl+Shift+N"),
    )?;
    let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &toggle_mode, &quick_add, &quit])?;

    let mut tray = TrayIconBuilder::new()
        .tooltip("日历清单")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.set_ignore_cursor_events(false);
                    let _ = window.show();
                    let _ = window.set_focus();
                    let _ = window.emit(
                        "interaction-mode-changed",
                        InteractionModePayload { interactive: true },
                    );
                }
                if let Some(state) = app.try_state::<InteractionModeState>() {
                    if let Ok(mut current) = state.interactive.lock() {
                        *current = true;
                    }
                }
            }
            "toggle_interaction_mode" => {
                if let Some(state) = app.try_state::<InteractionModeState>() {
                    let next = state.interactive.lock().map(|current| !*current).unwrap_or(true);
                    let _ = set_interactive_state(app, &state, next);
                }
            }
            "quick_add" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.set_ignore_cursor_events(false);
                    let _ = window.show();
                    let _ = window.set_focus();
                    let _ = window.emit("quick-add-requested", ());
                    let _ = window.emit(
                        "interaction-mode-changed",
                        InteractionModePayload { interactive: true },
                    );
                }
                if let Some(state) = app.try_state::<InteractionModeState>() {
                    if let Ok(mut current) = state.interactive.lock() {
                        *current = true;
                    }
                }
            }
            "quit" => {
                restore_safe_window_state(app);
                app.exit(0);
            }
            _ => {}
        });

    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }

    tray.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .manage(InteractionModeState {
            interactive: Mutex::new(true),
        })
        .manage(WindowModeState {
            desktop_resident: Mutex::new(true),
        })
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_interaction_mode,
            set_interaction_mode,
            toggle_interaction_mode,
            get_desktop_resident_mode,
            set_desktop_resident_mode,
            restore_safe_mode,
            load_app_data,
            export_app_data,
            create_data_backup,
            get_data_location,
            save_tasks_for_date,
            save_note,
            save_setting
        ])
        .setup(|app| {
            setup_tray(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                restore_safe_window_state(window.app_handle());
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

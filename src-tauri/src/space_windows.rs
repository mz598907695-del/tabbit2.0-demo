use tauri::{Manager, WebviewWindow, WebviewWindowBuilder};

#[tauri::command]
pub async fn open_space_window(
    window: WebviewWindow,
    id: Option<u32>,
    session: String,
) -> Result<(), String> {
    if window.label() != "main"
        || session.len() != 36
        || !session.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-')
    {
        return Err("Invalid space window request".into());
    }
    let app = window.app_handle();
    let label = id.map_or_else(|| "main".to_owned(), |id| format!("space-{id}"));
    let target = if let Some(existing) = app.get_webview_window(&label) {
        existing
    } else {
        let id = id.ok_or("Main window unavailable")?;
        let mut config = app.config().app.windows[0].clone();
        config.label = label;
        config.visible = false;
        let target = WebviewWindowBuilder::from_config(app, &config)
            .map_err(|e| e.to_string())?
            .initialization_script(format!("window.__TABBIT_SPACE__ = '{session}/{id}';"))
            .build()
            .map_err(|e| e.to_string())?;
        #[cfg(target_os = "macos")]
        {
            let child = target.clone();
            target
                .run_on_main_thread(move || super::initialize_backplate(&child))
                .map_err(|e| e.to_string())?;
        }
        if let (Ok(origin), Ok(screen), Ok(size)) = (
            window.outer_position(),
            window.current_monitor(),
            target.outer_size(),
        ) {
            if let Some(screen) = screen {
                let offset = (28. * screen.scale_factor()) as i32 * (1 + id as i32 % 3);
                let edge = screen.position();
                let x = (origin.x + offset)
                    .min(edge.x + screen.size().width as i32 - size.width as i32)
                    .max(edge.x);
                let y = (origin.y + offset)
                    .min(edge.y + screen.size().height as i32 - size.height as i32)
                    .max(edge.y);
                let _ = target.set_position(tauri::PhysicalPosition::new(x, y));
            }
        }
        target
    };
    target
        .show()
        .and_then(|_| target.unminimize())
        .and_then(|_| target.set_focus())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn close_space_windows(window: WebviewWindow, id: Option<u32>) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Only the main window can close space windows".into());
    }
    for (label, child) in window.app_handle().webview_windows() {
        if label.starts_with("space-") && id.is_none_or(|id| label == format!("space-{id}")) {
            child.destroy().map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

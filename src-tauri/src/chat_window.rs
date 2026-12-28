use tauri::{Manager, WebviewWindow, WebviewWindowBuilder};

fn focus(target: &WebviewWindow) -> Result<(), String> {
    target
        .show()
        .and_then(|_| target.unminimize())
        .and_then(|_| target.set_focus())
        .map_err(|err| err.to_string())
}

#[tauri::command]
pub async fn chat_window(
    window: WebviewWindow,
    action: String,
    session: Option<String>,
    dark: Option<bool>,
) -> Result<(), String> {
    let app = window.app_handle();
    if let Some(owner) = window.label().strip_prefix("chat-") {
        return match action.as_str() {
            "ready" => focus(&window),
            "theme" => window
                .set_theme(Some(if dark.unwrap_or(false) {
                    tauri::Theme::Dark
                } else {
                    tauri::Theme::Light
                }))
                .map_err(|err| err.to_string()),
            "close" => window.close().map_err(|err| err.to_string()),
            "dock" => {
                let parent = app
                    .get_webview_window(owner)
                    .ok_or("Missing browser window")?;
                focus(&parent)?;
                parent
                    .eval("window.dispatchEvent(new Event('tabbit-dock-chat'))")
                    .map_err(|err| err.to_string())?;
                window.destroy().map_err(|err| err.to_string())
            }
            _ => Err("Invalid Chat action".into()),
        };
    }
    if window.label() != "main" && !window.label().starts_with("space-") {
        return Err("Chat requires a browser window".into());
    }
    let label = format!("chat-{}", window.label());
    if let Some(target) = app.get_webview_window(&label) {
        return match action.as_str() {
            "focus" => focus(&target),
            "cancel" => target.destroy().map_err(|err| err.to_string()),
            _ => Err("Chat window already exists".into()),
        };
    }
    let session = session.ok_or("Missing Chat session")?;
    if action != "open"
        || session.len() != 36
        || !session.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-')
    {
        return Err("Invalid Chat session".into());
    }
    let mut config = app.config().app.windows[0].clone();
    config.label = label;
    config.title = "Chat".into();
    config.visible = false;
    config.width = 400.;
    config.height = 600.;
    config.min_width = Some(320.);
    config.min_height = Some(340.);
    let target = WebviewWindowBuilder::from_config(app, &config)
        .map_err(|err| err.to_string())?
        .initialization_script(format!("window.__TABBIT_CHAT__ = '{session}';"))
        .build()
        .map_err(|err| err.to_string())?;
    let _ = target.set_theme(Some(if dark.unwrap_or(false) {
        tauri::Theme::Dark
    } else {
        tauri::Theme::Light
    }));
    #[cfg(target_os = "macos")]
    {
        let child = target.clone();
        target
            .run_on_main_thread(move || super::initialize_backplate(&child))
            .map_err(|err| err.to_string())?;
    }
    if let (Ok(origin), Ok(size), Ok(Some(screen)), Ok(child)) = (
        window.outer_position(),
        window.outer_size(),
        window.current_monitor(),
        target.outer_size(),
    ) {
        let inset = (24. * screen.scale_factor()) as i32;
        let area = screen.work_area();
        let x = origin.x + size.width as i32 - child.width as i32 + inset;
        let y = origin.y + inset;
        let _ = target.set_position(tauri::PhysicalPosition::new(
            x.min(area.position.x + area.size.width as i32 - child.width as i32)
                .max(area.position.x),
            y.min(area.position.y + area.size.height as i32 - child.height as i32)
                .max(area.position.y),
        ));
    }
    Ok(())
}

#[tauri::command]
pub fn chat_composer(window: WebviewWindow, layout: Option<[f64; 7]>) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        unsafe extern "C" {
            fn tabbit_chat_composer(view: *mut std::ffi::c_void, layout: *const f64);
        }
        let layout = layout.filter(|r| r[2] > 0. && r[3] > 0. && r[4] > 0.);
        window
            .with_webview(move |view| unsafe {
                let rect = layout.as_ref().map_or(std::ptr::null(), |r| r.as_ptr());
                tabbit_chat_composer(view.inner(), rect);
            })
            .map_err(|err| err.to_string())?;
    }
    #[cfg(not(target_os = "macos"))]
    let _ = (window, layout);
    Ok(())
}

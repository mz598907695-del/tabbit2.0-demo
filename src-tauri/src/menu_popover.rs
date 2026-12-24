use std::ffi::{CString, c_char, c_void};

unsafe extern "C" {
    fn tabbit_menu_panel(
        view: *mut c_void,
        html: *const c_char,
        data: *const c_char,
        session: u32,
        x: f64,
        y: f64,
        width: f64,
        height: f64,
        dark: bool,
    );
}

#[tauri::command]
pub fn menu_popover(
    window: tauri::WebviewWindow,
    html: Option<String>,
    data: Option<serde_json::Value>,
    session: u32,
    anchor: Option<[f64; 4]>,
    dark: Option<bool>,
) -> Result<(), String> {
    let payload = data
        .map(|value| CString::new(value.to_string()))
        .transpose()
        .map_err(|e| e.to_string())?;
    let document = html
        .map(CString::new)
        .transpose()
        .map_err(|e| e.to_string())?;
    let [x, y, width, height] = anchor.unwrap_or_default();
    window
        .with_webview(move |webview| {
            // Tauri runs this closure on the main thread, keeping both the WKWebView
            // and the UTF-8 buffer alive for the synchronous AppKit call.
            unsafe {
                tabbit_menu_panel(
                    webview.inner(),
                    document.as_ref().map_or(std::ptr::null(), |s| s.as_ptr()),
                    payload.as_ref().map_or(std::ptr::null(), |s| s.as_ptr()),
                    session,
                    x,
                    y,
                    width,
                    height,
                    dark.unwrap_or(false),
                );
            }
        })
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn context_menu(
    window: tauri::WebviewWindow,
    rows: Vec<serde_json::Value>,
    point: [f64; 2],
    dark: bool,
) -> Result<i32, String> {
    unsafe extern "C" {
        fn tabbit_context_menu(
            view: *mut c_void,
            json: *const c_char,
            x: f64,
            y: f64,
            dark: bool,
        ) -> i32;
    }
    let json = CString::new(serde_json::to_vec(&rows).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    let (send, receive) = tokio::sync::oneshot::channel();
    window.with_webview(move |view| {
        let result = unsafe {
            tabbit_context_menu(view.inner(), json.as_ptr(), point[0], point[1], dark)
        };
        let _ = send.send(result);
    }).map_err(|e| e.to_string())?;
    receive.await.map_err(|e| e.to_string())
}

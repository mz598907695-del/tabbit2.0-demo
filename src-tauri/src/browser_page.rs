// Commands are only accepted from a local browser shell. The site view itself
// is an independent WKWebView with no Tauri initialization script or IPC.
#[tauri::command]
pub fn browser_page(
    window: tauri::WebviewWindow,
    request: serde_json::Value,
) -> Result<(), String> {
    if window.label() != "main" && !window.label().starts_with("space-") {
        return Err("Not a browser window".into());
    }
    #[cfg(target_os = "macos")]
    {
        use std::ffi::{CString, c_char, c_void};
        unsafe extern "C" {
            fn tabbit_browser_page(owner: *mut c_void, json: *const c_char);
        }
        let json = CString::new(request.to_string()).map_err(|err| err.to_string())?;
        window
            .with_webview(move |view| unsafe {
                tabbit_browser_page(view.inner(), json.as_ptr());
            })
            .map_err(|err| err.to_string())
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = request;
        Err("Embedded browsing requires macOS".into())
    }
}

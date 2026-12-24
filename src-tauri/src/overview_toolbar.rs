use std::ffi::{CString, c_char, c_void};

unsafe extern "C" {
    fn tabbit_overview_toolbar(view: *mut c_void, items: *const c_char);
}

#[derive(serde::Deserialize, serde::Serialize)]
pub struct ToolbarItem {
    action: String,
    label: String,
    symbol: String,
    disabled: bool,
}

#[tauri::command]
pub fn overview_toolbar(
    window: tauri::WebviewWindow,
    items: Option<Vec<ToolbarItem>>,
) -> Result<(), String> {
    let data = items
        .map(|items| serde_json::to_string(&items))
        .transpose()
        .map_err(|e| e.to_string())?
        .map(CString::new)
        .transpose()
        .map_err(|e| e.to_string())?;
    window
        .with_webview(move |webview| unsafe {
            tabbit_overview_toolbar(
                webview.inner(),
                data.as_ref().map_or(std::ptr::null(), |s| s.as_ptr()),
            );
        })
        .map_err(|e| e.to_string())
}

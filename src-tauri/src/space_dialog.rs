#[cfg(not(target_os = "macos"))]
#[tauri::command]
pub fn space_dialog() -> Result<(), String> {
    Err("Native space sheets require macOS".into())
}

#[cfg(target_os = "macos")]
#[tauri::command]
pub async fn space_dialog(
    window: tauri::WebviewWindow,
    html: String,
    request: serde_json::Value,
) -> Result<Option<(String, i64)>, String> {
    use block2::{DynBlock, RcBlock};
    use std::cell::RefCell;
    use std::ffi::{CStr, CString, c_char, c_void};

    unsafe extern "C" {
        fn tabbit_space_dialog(
            view: *mut c_void,
            html: *const c_char,
            request: *const c_char,
            completion: &DynBlock<dyn Fn(*const c_char, i64)>,
        );
    }

    let document = CString::new(html).map_err(|e| e.to_string())?;
    let payload = CString::new(request.to_string()).map_err(|e| e.to_string())?;
    let (send, receive) = tokio::sync::oneshot::channel();
    window
        .with_webview(move |view| {
            let sender = RefCell::new(Some(send));
            let completion = RcBlock::new(move |name: *const c_char, index: i64| {
                if let Some(sender) = sender.take() {
                    let result = if index < 0 {
                        Err("Cannot open space sheet".to_string())
                    } else {
                        // AppKit supplies a borrowed UTF-8 string only during the callback.
                        Ok((!name.is_null()).then(|| {
                            (
                                unsafe { CStr::from_ptr(name) }
                                    .to_string_lossy()
                                    .into_owned(),
                                index,
                            )
                        }))
                    };
                    let _ = sender.send(result);
                }
            });
            // AppKit copies the completion block for the lifetime of the sheet.
            unsafe {
                tabbit_space_dialog(
                    view.inner(),
                    document.as_ptr(),
                    payload.as_ptr(),
                    &completion,
                )
            };
        })
        .map_err(|e| e.to_string())?;
    receive.await.map_err(|e| e.to_string())?
}

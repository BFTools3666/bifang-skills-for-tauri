/// 第二进程或已验证深链接只恢复已有主窗口。
fn restore_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show().and_then(|_| window.unminimize()).and_then(|_| window.set_focus());
    }
}

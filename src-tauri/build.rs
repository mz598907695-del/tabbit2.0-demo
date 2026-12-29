fn main() {
    println!("cargo:rerun-if-changed=icons");
    println!("cargo:rerun-if-changed=Info.plist");
    println!("cargo:rerun-if-changed=Entitlements.plist");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
        println!("cargo:rerun-if-changed=src/audio_capture.m");
        println!("cargo:rerun-if-changed=src/audio_capture.h");
        println!("cargo:rerun-if-changed=src/web_first_frame.h");
        println!("cargo:rerun-if-changed=src/menu_popover.m");
        println!("cargo:rerun-if-changed=src/space_dialog.m");
        println!("cargo:rerun-if-changed=src/overview_toolbar.m");
        println!("cargo:rerun-if-changed=src/browser_page.m");
        println!("cargo:rerun-if-changed=src/browser_files.h");
        println!("cargo:rerun-if-changed=src/browser_download.h");
        println!("cargo:rerun-if-changed=src/chat_button.m");
        println!("cargo:rerun-if-changed=src/window_buttons.m");
        cc::Build::new()
            .file("src/menu_popover.m")
            .file("src/space_dialog.m")
            .file("src/overview_toolbar.m")
            .file("src/browser_page.m")
            .file("src/chat_button.m")
            .file("src/window_buttons.m")
            .flag("-fobjc-arc")
            .compile("tabbit_native_controls");
        println!("cargo:rustc-link-lib=framework=WebKit");
        println!("cargo:rustc-link-lib=framework=QuartzCore");
        let mut audio = cc::Build::new();
        audio
            .file("src/audio_capture.m")
            .flag("-fobjc-arc")
            .flag("-Wno-deprecated-declarations");
        let compiler = audio.get_compiler();
        let runtime = std::process::Command::new(compiler.path())
            .arg("-print-file-name=libclang_rt.osx.a")
            .output()
            .expect("failed to locate the macOS Clang runtime");
        let runtime = String::from_utf8(runtime.stdout)
            .expect("the macOS Clang runtime path was not UTF-8");
        let runtime = runtime.trim();
        if !runtime.is_empty() && std::path::Path::new(runtime).is_file() {
            // Rust links with -nodefaultlibs, so availability checks emitted by
            // Objective-C do not receive Clang's runtime automatically.
            println!("cargo:rustc-link-arg={runtime}");
        } else {
            panic!("the macOS Clang runtime was not found: {runtime}");
        }
        audio.compile("tabbit_audio_capture");
        println!("cargo:rustc-link-lib=framework=CoreAudio");
        println!("cargo:rustc-link-lib=framework=AudioToolbox");
        println!("cargo:rustc-link-lib=framework=Foundation");
    }
    tauri_build::build()
}

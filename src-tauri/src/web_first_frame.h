#pragma once
#import <WebKit/WebKit.h>

// WebKit can return layout measurements before committing the resized page.
// Request one point after updates to flush painting without copying the view.
// A nil callback warms the drawing path while the document is idle.
static inline void TBWhenPainted(WKWebView *web, void (^present)(void)) {
    WKSnapshotConfiguration *config = [WKSnapshotConfiguration new];
    config.rect = NSMakeRect(0, 0, 1, 1);
    config.afterScreenUpdates = YES;
    __block void (^pending)(void) = present;
    void (^finish)(void) = ^{
        if (!pending) return;
        void (^show)(void) = pending;
        pending = nil;
        show();
    };
    [web takeSnapshotWithConfiguration:config completionHandler:^(NSImage * __unused image, NSError * __unused error) {
        finish();
    }];
    // A detached WebView may be throttled. Never hold up AppKit for a slow snapshot.
    if (present) dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 24 * NSEC_PER_MSEC),
                                dispatch_get_main_queue(), finish);
}

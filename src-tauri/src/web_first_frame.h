#pragma once
#import <WebKit/WebKit.h>

// WebKit can return layout measurements before committing the resized page.
// Request one point after updates to flush painting without copying the view.
// A nil callback warms the drawing path while the document is idle.
static inline void TBWaitForPaint(WKWebView *web, int64_t timeoutMS, void (^completion)(BOOL)) {
    WKSnapshotConfiguration *config = [WKSnapshotConfiguration new];
    config.rect = NSMakeRect(0, 0, 1, 1);
    config.afterScreenUpdates = YES;
    __block void (^pending)(BOOL) = completion;
    void (^finish)(BOOL) = ^(BOOL painted) {
        if (!pending) return;
        void (^callback)(BOOL) = pending;
        pending = nil;
        callback(painted);
    };
    [web takeSnapshotWithConfiguration:config completionHandler:^(NSImage *image, NSError *error) {
        finish(image != nil && error == nil);
    }];
    if (completion) dispatch_after(dispatch_time(DISPATCH_TIME_NOW, timeoutMS * NSEC_PER_MSEC),
                                   dispatch_get_main_queue(), ^{ finish(NO); });
}

// Sheets already have a window hosting the web view. Keep their short deadline.
static inline void TBWhenPainted(WKWebView *web, void (^present)(void)) {
    if (!present) { TBWaitForPaint(web, 0, nil); return; }
    TBWaitForPaint(web, 24, ^(BOOL __unused painted) { present(); });
}

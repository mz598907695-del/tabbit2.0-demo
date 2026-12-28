#pragma once
#import <WebKit/WebKit.h>

// Finish once, even if WebKit returns after the fallback has taken over.
// A timeout or a failed snapshot never counts as a painted frame.
static inline void TBSnapshot(WKWebView *web, WKSnapshotConfiguration *config,
                              void (^completion)(NSImage *)) {
    __block void (^pending)(NSImage *) = completion;
    void (^finish)(NSImage *) = ^(NSImage *image) {
        if (!pending) return;
        void (^callback)(NSImage *) = pending;
        pending = nil;
        callback(image);
    };
    [web takeSnapshotWithConfiguration:config completionHandler:^(NSImage *image, NSError *error) {
        finish(error ? nil : image);
    }];
    if (completion) dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC),
                                   dispatch_get_main_queue(), ^{ finish(nil); });
}

// A successful snapshot of the transparent corner says nothing about the
// content. Sample the whole page, including narrow icons and light text.
static inline BOOL TBHasContent(NSImage *image) {
    CGImageRef source = [image CGImageForProposedRect:NULL context:nil hints:nil];
    if (!source) return NO;
    enum { side = 96 };
    uint8_t pixels[side * side * 4];
    CGColorSpaceRef colors = CGColorSpaceCreateDeviceRGB();
    CGContextRef ctx = CGBitmapContextCreate(pixels, side, side, 8, side * 4, colors,
                                             kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
    CGColorSpaceRelease(colors);
    if (!ctx) return NO;
    CGContextSetBlendMode(ctx, kCGBlendModeCopy);
    CGContextDrawImage(ctx, CGRectMake(0, 0, side, side), source);
    CGContextRelease(ctx);
    // Reject both transparent and uniformly filled frames.
    unsigned int different = 0;
    for (size_t i = 4; i < sizeof(pixels); i += 4) {
        for (size_t c = 0; c < 4; ++c) {
            if (abs(pixels[i+c] - pixels[c]) > 8) {
                if (++different >= 4) return YES;
                break;
            }
        }
    }
    return NO;
}

static inline void TBWaitForPaint(WKWebView *web, void (^completion)(BOOL)) {
    WKSnapshotConfiguration *config = [WKSnapshotConfiguration new];
    config.afterScreenUpdates = YES;
    if (!completion) {
        config.rect = NSMakeRect(0, 0, 1, 1);
        TBSnapshot(web, config, nil);
        return;
    }
    config.snapshotWidth = @128;
    TBSnapshot(web, config, ^(NSImage *image) {
        if (!image || TBHasContent(image)) { completion(image != nil); return; }
        // Give a blank first frame one more paint before using the web fallback.
        [web setNeedsDisplay:YES];
        TBSnapshot(web, config, ^(NSImage *next) { completion(next && TBHasContent(next)); });
    });
}

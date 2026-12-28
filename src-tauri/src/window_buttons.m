#import <Cocoa/Cocoa.h>
#import <objc/runtime.h>

// AppKit and Tao can re-lay out the titlebar on resize or fullscreen changes.
// Move only the three standard buttons, leaving the titlebar and web view intact.
@interface TBWindowButtons : NSObject
@property(nonatomic, weak) NSWindow *window;
@property(nonatomic) CGFloat originalCenter;
@property(nonatomic) CGFloat targetCenter;
@end

static CGFloat centerFromTop(NSWindow *window, NSButton *button) {
    NSRect rect = [button convertRect:button.bounds toView:nil];
    return NSHeight(window.frame) - NSMidY(rect);
}

@implementation TBWindowButtons
- (void)align:(NSNotification *)note {
    NSWindow *window = self.window;
    if (!window || (window.styleMask & NSWindowStyleMaskFullScreen)) return;
    for (NSWindowButton kind = NSWindowCloseButton; kind <= NSWindowZoomButton; kind++) {
        NSButton *button = [window standardWindowButton:kind];
        if (!button.superview) continue;
        CGFloat delta = self.targetCenter - centerFromTop(window, button);
        if (fabs(delta) < 0.25) continue;
        NSPoint origin = button.frame.origin;
        origin.y += button.superview.isFlipped ? delta : -delta;
        [button setFrameOrigin:origin];
    }
}
@end

void tabbit_align_window_buttons(NSView *view, double center) {
    static char key;
    NSWindow *window = view.window;
    NSButton *close = [window standardWindowButton:NSWindowCloseButton];
    if (!close.superview) return;
    TBWindowButtons *alignment = objc_getAssociatedObject(window, &key);
    if (!alignment) {
        if (center == 0) return;
        alignment = [TBWindowButtons new];
        alignment.window = window;
        alignment.originalCenter = centerFromTop(window, close);
        objc_setAssociatedObject(window, &key, alignment, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        [NSNotificationCenter.defaultCenter addObserver:alignment selector:@selector(align:)
            name:NSWindowDidUpdateNotification object:window];
    }
    alignment.targetCenter = center ?: alignment.originalCenter;
    [alignment align:nil];
    if (center == 0) {
        [NSNotificationCenter.defaultCenter removeObserver:alignment];
        objc_setAssociatedObject(window, &key, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    }
}

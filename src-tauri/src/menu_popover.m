#import <Cocoa/Cocoa.h>
#import "web_first_frame.h"

// This window owns one reusable, isolated web view. It has no Tauri bridge.
@interface TBMenuPanel : NSObject <NSPopoverDelegate, WKScriptMessageHandler, WKNavigationDelegate>
@property(nonatomic, strong) NSPopover *popover;
@property(nonatomic, strong) WKWebView *content;
@property(nonatomic, weak) WKWebView *owner;
@property(nonatomic) unsigned int session;
@property(nonatomic) NSRect anchor;
@property(nonatomic) BOOL ready;
@property(nonatomic) NSSize profileSize;
@property(nonatomic) BOOL profile;
@property(nonatomic, strong) NSImageView *transition;
@property(nonatomic, copy) NSString *payload;
@property(nonatomic, copy) NSString *document;
@end

@implementation TBMenuPanel
- (instancetype)init {
    if (!(self = [super init])) return nil;
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
    [config.userContentController addScriptMessageHandler:self name:@"menu"];
    _content = [[WKWebView alloc] initWithFrame:NSMakeRect(0, 0, 280, 400) configuration:config];
    [_content setValue:@NO forKey:@"drawsBackground"];
    _content.navigationDelegate = self;
    NSViewController *controller = [NSViewController new];
    controller.view = [[NSView alloc] initWithFrame:_content.frame];
    _content.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    [controller.view addSubview:_content];
    _popover = [NSPopover new];
    _popover.behavior = NSPopoverBehaviorTransient;
    _popover.contentViewController = controller;
    _popover.contentSize = _content.frame.size;
    _popover.delegate = self;
    return self;
}

- (void)finish:(id)action {
    if (!self.session) return;
    NSDictionary *result = @{@"session":@(self.session), @"action":action};

    NSData *json = [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
    NSString *event = [NSString stringWithFormat:
        @"window.dispatchEvent(new CustomEvent('tabbit-menu-result',{detail:%@}))",
        [[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding]];
    [self.owner evaluateJavaScript:event completionHandler:nil];
    if ([action isKindOfClass:NSDictionary.class] && [action[@"keepOpen"] boolValue]) return;
    [self endTransition];
    self.profileSize = NSZeroSize;
    self.session = 0;
    self.payload = nil;
    if (self.ready) [self.content evaluateJavaScript:@"window.clearMenu()" completionHandler:nil];
    if (self.popover.shown) [self.popover close];
}

// Attaching to a new AppKit window can replace WebKit's compositing layer.
// Check again on screen, without delaying the popover animation.
- (void)popoverDidShow:(NSNotification *)notification {
    NSString *request = self.payload;
    if (!request || self.transition) return;
    [self.content setNeedsDisplay:YES];
    TBWaitForPaint(self.content, ^(BOOL painted) {
        if (!painted && self.payload == request && !self.transition && self.popover.shown)
            [self finish:@"fallback"];
    });
}

- (void)popoverDidClose:(NSNotification *)notification {
    if (!self.popover.shown) [self finish:@"close"];
}

- (void)endTransition {
    [self.transition removeFromSuperview];
    self.transition = nil;
    self.content.alphaValue = 1;
    self.content.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
}

// Freeze the current page while the same web view lays out the destination at
// its final width. The cover also identifies callbacks from a cancelled switch.
- (void)switchProfilePage:(BOOL)notifications {
    if (self.transition || notifications == (self.profileSize.width > 0)) return;
    NSView *host = self.popover.contentViewController.view;
    NSImageView *cover = [[NSImageView alloc] initWithFrame:host.bounds];
    self.transition = cover;
    NSSize previous = self.popover.contentSize;
    NSSize target = notifications ? NSMakeSize(570, 460) : self.profileSize;
    BOOL dark = [self.popover.appearance.name isEqualToString:NSAppearanceNameDarkAqua];
    NSString *script = notifications
        ? [NSString stringWithFormat:@"window.renderMenu({kind:'notifications',fromProfile:true},%@)", dark ? @"true" : @"false"]
        : self.payload;
    TBSnapshot(self.content, nil, ^(NSImage *image) {
        if (self.transition != cover) return;
        if (!image || !TBHasContent(image)) { [self finish:@"fallback"]; return; }
        cover.image = image;
        [host addSubview:cover];
        self.content.alphaValue = 0;
        self.content.autoresizingMask = NSViewNotSizable;
        [self.content setFrameSize:target];
        [self.content evaluateJavaScript:script completionHandler:^(id height, NSError *renderError) {
            if (self.transition != cover) return;
            if (renderError || ![height isKindOfClass:NSNumber.class] || [height doubleValue] <= 0) {
                [self finish:@"fallback"];
                return;
            }
            TBWaitForPaint(self.content, ^(BOOL painted) {
                if (self.transition != cover) return;
                if (!painted) { [self finish:@"fallback"]; return; }
                self.profileSize = notifications ? previous : NSZeroSize;
                self.popover.contentSize = target;
                [host setFrameSize:target];
                self.content.frame = host.bounds;
                [self endTransition];
                if (!notifications) [self.content evaluateJavaScript:
                    @"document.querySelector('.profile-menu-bell')?.focus();void 0" completionHandler:nil];
            });
        }];
    });
}

- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    if (!self.popover.shown || !message.frameInfo.mainFrame) return;
    if (self.profile && [message.body isEqual:@"notifications"]) {
        [self switchProfilePage:YES];
        return;
    }
    if (self.profileSize.width && [message.body isEqual:@"escape"]) {
        [self switchProfilePage:NO];
        return;
    }
    if ([message.body isKindOfClass:NSDictionary.class] &&
        ([message.body[@"selection"] isKindOfClass:NSDictionary.class] ||
         [message.body[@"pins"] isKindOfClass:NSArray.class] ||
         [message.body[@"prefs"] isKindOfClass:NSDictionary.class])) {
        [self finish:message.body];
        return;
    }
    NSArray *actions = @[@"custom", @"official", @"close", @"escape", @"horizontal", @"vertical",
                         @"overview", @"expand", @"collapse", @"create", @"edit", @"delete"];
    if ([actions containsObject:message.body] || [message.body isKindOfClass:NSNumber.class])
        [self finish:message.body];
}

- (void)present {
    unsigned int session = self.session;
    if (!session || !self.ready) return;
    // Session numbers are local to each window, but this panel is shared.
    NSString *request = self.payload;
    [self.content evaluateJavaScript:request completionHandler:^(id height, NSError *error) {
        if (self.session != session || self.payload != request) return;
        NSWindow *window = self.owner.window;
        if (error || !window.visible || ![height isKindOfClass:NSNumber.class] || [height doubleValue] <= 0) {
            [self finish:@"fallback"];
            return;
        }
        NSRect screen = (window.screen ?: NSScreen.mainScreen).visibleFrame;
        NSRect rect = [window convertRectToScreen:[self.owner convertRect:self.anchor toView:nil]];
        CGFloat room = MAX(NSMinY(rect)-NSMinY(screen), NSMaxY(screen)-NSMaxY(rect)) - 36;
        self.popover.contentSize = NSMakeSize(self.content.frame.size.width, MIN([height doubleValue], MAX(120,room)));
        [self.popover.contentViewController.view setFrameSize:self.popover.contentSize];
        [self.content setFrameSize:self.popover.contentSize];
        // A detached menu may still have the empty warm-up frame after layout.
        // Only a successful paint may reveal it. Fall back on timeout or error.
        TBWaitForPaint(self.content, ^(BOOL painted) {
            if (self.session != session || self.payload != request) return;
            if (!painted || self.owner.window != window || !window.visible) {
                [self finish:@"fallback"];
                return;
            }
            [self.popover showRelativeToRect:self.anchor ofView:self.owner preferredEdge:self.owner.flipped ? NSMaxYEdge : NSMinYEdge];
            if (!self.popover.shown) [self finish:@"fallback"];
        });
    }];
}

- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
    self.ready = YES;
    if (self.session) [self present];
    else TBWaitForPaint(webView, nil);
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView {
    self.ready = NO;
    self.document = nil;
    [self finish:@"fallback"];
}

- (void)webView:(WKWebView *)webView didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    if (error.code != NSURLErrorCancelled) [self webViewWebContentProcessDidTerminate:webView];
}

- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    if (error.code != NSURLErrorCancelled) [self webViewWebContentProcessDidTerminate:webView];
}
@end

void tabbit_menu_panel(void *pointer, const char *html, const char *data, unsigned int session,
                       double x, double y, double width, double height, bool dark) {
    static TBMenuPanel *panel;
    WKWebView *owner = (__bridge WKWebView *)pointer;
    if (!data) {
        if (panel.owner == owner && panel.session == session) [panel finish:@"close"];
        return;
    }
    if (!panel) panel = [TBMenuPanel new];
    NSString *document = html ? [NSString stringWithUTF8String:html] : nil;
    if (!session && html) {
        if (!panel.session && !panel.document) {
            panel.ready = NO;
            panel.document = document;
            [panel.content loadHTMLString:panel.document baseURL:nil];
        }
        return;
    }
    [panel finish:@"close"];
    panel.owner = owner;
    panel.session = session;
    NSString *json = [NSString stringWithUTF8String:data];
    NSDictionary *params = [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
    NSDictionary *widths = @{@"chatSettings":@288, @"chatHistory":@320, @"translate":@320, @"extensions":@320, @"notifications":@570, @"history":@230, @"model":@280, @"approval":@336, @"choice":@230, @"tabs":@280, @"space":@230, @"profile":@320, @"more":@260, @"ideas":@286};
    NSNumber *size = [params isKindOfClass:NSDictionary.class] ? widths[params[@"kind"]] : nil;
    if (!size || !owner.window.visible || (!html && !panel.document)) { [panel finish:@"fallback"]; return; }
    panel.profile = [params[@"kind"] isEqual:@"profile"];
    panel.popover.appearance = [NSAppearance appearanceNamed:dark ? NSAppearanceNameDarkAqua : NSAppearanceNameAqua];
    NSRect bounds = owner.bounds;
    panel.anchor = NSMakeRect(x * bounds.size.width, (owner.flipped ? y : 1-y-height) * bounds.size.height,
                              width * bounds.size.width, height * bounds.size.height);
    panel.popover.contentSize = NSMakeSize(size.doubleValue, 1000);
    [panel.content setFrameSize:panel.popover.contentSize];
    panel.payload = [NSString stringWithFormat:@"window.renderMenu(%@,%@)", json, dark ? @"true" : @"false"];
    // A new owner (including detached Chat) can send the same document again.
    // Reuse the in-flight navigation or the already painted document.
    if (document && ![panel.document isEqualToString:document]) {
        panel.ready = NO;
        panel.document = document;
        [panel.content loadHTMLString:panel.document baseURL:nil];
    } else {
        [panel present];
    }
}

// AppKit tracks the pointer, keyboard and submenus. Only return a row ID to
// the originating WebView once tracking has ended.
@interface TBContextMenu : NSObject
@property(nonatomic) NSInteger selected;
@end

@implementation TBContextMenu
- (void)choose:(NSMenuItem *)sender { self.selected = sender.tag; }
- (NSMenu *)build:(NSArray *)rows {
    NSMenu *menu = [NSMenu new];
    menu.autoenablesItems = NO;
    for (NSDictionary *row in rows) {
        if ([row[@"separator"] boolValue]) {
            [menu addItem:NSMenuItem.separatorItem];
            continue;
        }
        NSString *title = row[@"label"];
        NSMenuItem *item = [[NSMenuItem alloc] initWithTitle:title action:@selector(choose:) keyEquivalent:row[@"key"] ?: @""];
        item.target = self;
        item.tag = [row[@"id"] integerValue];
        item.enabled = ![row[@"disabled"] boolValue];
        item.state = [row[@"checked"] boolValue] ? NSControlStateValueOn : NSControlStateValueOff;
        item.toolTip = row[@"hint"];
        if ([row[@"image"] isKindOfClass:NSString.class]) {
            NSData *png = [[NSData alloc] initWithBase64EncodedString:row[@"image"] options:0];
            NSImage *icon = [[NSImage alloc] initWithData:png];
            icon.size = NSMakeSize(16, 16);
            icon.template = YES;
            item.image = icon;
        }
        if (!item.image && row[@"symbol"]) item.image = [NSImage imageWithSystemSymbolName:row[@"symbol"] accessibilityDescription:nil];
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 270000
        if (@available(macOS 27.0, *)) item.preferredImageVisibility = NSMenuItemImageVisibilityVisible;
#endif
        if (row[@"children"]) item.submenu = [self build:row[@"children"]];
        if ([row[@"danger"] boolValue]) item.attributedTitle = [[NSAttributedString alloc] initWithString:title attributes:@{NSForegroundColorAttributeName:NSColor.systemRedColor}];
        [menu addItem:item];
    }
    return menu;
}
@end

int32_t tabbit_context_menu(void *pointer, const char *json, double x, double y, bool dark) {
    WKWebView *view = (__bridge WKWebView *)pointer;
    NSArray *rows = [NSJSONSerialization JSONObjectWithData:[NSData dataWithBytes:json length:strlen(json)] options:0 error:nil];
    if (!view.window.visible || ![rows isKindOfClass:NSArray.class]) return -2;
    TBContextMenu *target = [TBContextMenu new];
    target.selected = -1;
    NSMenu *menu = [target build:rows];
    menu.appearance = [NSAppearance appearanceNamed:dark ? NSAppearanceNameDarkAqua : NSAppearanceNameAqua];
    NSPoint point = NSMakePoint(x * view.bounds.size.width, (view.flipped ? y : 1-y) * view.bounds.size.height);
    [menu popUpMenuPositioningItem:nil atLocation:point inView:view];
    return (int32_t)target.selected;
}

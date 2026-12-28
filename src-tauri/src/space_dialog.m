#import "web_first_frame.h"

typedef void (^TBCompletion)(const char *, int64_t);

@interface TBSpacePanel : NSPanel
@end
@implementation TBSpacePanel
- (BOOL)canBecomeKeyWindow { return YES; }

- (void)display {
    // beginSheet draws the panel synchronously while changing its style mask.
    // Hide the frame material before that first draw, including the shadow
    // margins. The glass inside contentView and the parent's dimmer stay intact.
    NSView *content = self.contentView;
    for (NSView *sibling in content.superview.subviews) {
        if (sibling != content && !sibling.hidden && [sibling isKindOfClass:NSVisualEffectView.class]
            && NSEqualRects(sibling.frame, content.frame)) {
            sibling.hidden = YES;
        }
    }
    [super display];
}
@end

// Keep the native sheet and modal event handling, but share the demo's React
// content and tokens. This isolated web view has no Tauri bridge.
@interface TBSpaceSheet : NSObject <WKScriptMessageHandler, WKNavigationDelegate, NSPopoverDelegate>
@property(nonatomic) BOOL ready;
@property(nonatomic, weak) NSWindow *owner;
@property(nonatomic, strong) TBSpacePanel *panel;
@property(nonatomic, strong) WKWebView *web;
@property(nonatomic, copy) NSString *request;
@property(nonatomic, copy) TBCompletion completion;
@property(nonatomic, strong) id monitor;
@property(nonatomic, strong) NSPopover *picker;
@property(nonatomic, copy) NSArray<NSView *> *actions;
@end

static TBSpaceSheet *preparedSheet;
static NSString *sheetDocument;

@implementation TBSpaceSheet
- (void)activateAction:(NSButton *)button {
    NSString *script = [NSString stringWithFormat:@"window.activateAction(%ld)", (long)button.tag];
    [self.web evaluateJavaScript:script completionHandler:nil];
}

static NSColor *buttonColor(NSArray<NSNumber *> *rgba) {
    return [NSColor colorWithSRGBRed:rgba[0].doubleValue / 255.0
        green:rgba[1].doubleValue / 255.0 blue:rgba[2].doubleValue / 255.0
        alpha:rgba.count > 3 ? rgba[3].doubleValue : 1];
}

- (void)installActions:(NSArray<NSDictionary *> *)items inFrame:(NSRect)card API_AVAILABLE(macos(26.0)) {
    NSMutableArray *actions = [NSMutableArray array];
    for (NSDictionary *item in items) {
        CGFloat h = [item[@"height"] doubleValue];
        NSRect frame = NSMakeRect(NSMinX(card) + [item[@"x"] doubleValue], NSMaxY(card) - [item[@"y"] doubleValue] - h,
                                  [item[@"width"] doubleValue], h);
        NSGlassEffectView *glass = [[NSGlassEffectView alloc] initWithFrame:frame];
        glass.cornerRadius = [item[@"radius"] doubleValue];
        glass.tintColor = buttonColor(item[@"fill"]);
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 270000
        if (@available(macOS 27.0, *)) glass.effectIsInteractive = YES;
#endif
        NSButton *button = [NSButton buttonWithTitle:item[@"title"] target:self action:@selector(activateAction:)];
        button.tag = actions.count;
        button.bordered = NO;
        button.font = [NSFont systemFontOfSize:14 weight:NSFontWeightMedium];
        button.contentTintColor = buttonColor(item[@"text"]);
        button.frame = glass.bounds;
        button.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
        // VoiceOver and keyboard navigation still use the underlying web controls.
        button.accessibilityElement = NO;
        button.enabled = ![item[@"disabled"] boolValue];
        glass.alphaValue = button.enabled ? 1 : .4;
        glass.contentView = button;
        [self.panel.contentView addSubview:glass];
        [actions addObject:glass];
    }
    self.actions = actions;
}

- (void)selectIcon:(NSButton *)button {
    // Commit the choice before the popover's dismissal animation finishes.
    NSString *script = [NSString stringWithFormat:@"window.finishPicker(%ld)", (long)button.tag];
    [self.web evaluateJavaScript:script completionHandler:nil];
    self.picker.delegate = nil;
    [self.picker close];
    self.picker = nil;
}

- (void)popoverDidClose:(NSNotification *)note {
    if (note.object != self.picker) return;
    self.picker = nil;
    [self.web evaluateJavaScript:@"window.finishPicker(-1)" completionHandler:nil];
}

- (void)showPicker:(NSDictionary *)data {
    if (self.picker) return;
    NSArray *icons = data[@"icons"];
    NSArray *anchor = data[@"anchor"];
    NSViewController *controller = [NSViewController new];
    const NSUInteger columns = 7;
    CGFloat gridHeight = 14 + 38 * ((icons.count + columns - 1) / columns);
    controller.view = [[NSView alloc] initWithFrame:NSMakeRect(0, 0, 14 + 38 * columns, gridHeight)];
    for (NSUInteger i = 0; i < icons.count; i++) {
        NSData *bytes = [[NSData alloc] initWithBase64EncodedString:icons[i][@"image"] options:0];
        NSImage *image = [[NSImage alloc] initWithData:bytes];
        if (!image) {
            [self.web evaluateJavaScript:@"window.finishPicker(-1)" completionHandler:nil];
            return;
        }
        image.size = NSMakeSize(20, 20);
        NSButton *choice = [NSButton buttonWithImage:image target:self action:@selector(selectIcon:)];
        choice.frame = NSMakeRect(10 + (i % columns) * 38, gridHeight - 42 - (i / columns) * 38, 32, 32);
        choice.bordered = NO;
        choice.tag = i;
        choice.toolTip = icons[i][@"name"];
        choice.accessibilityLabel = choice.toolTip;
        choice.showsBorderOnlyWhileMouseInside = YES;
        if (i == [data[@"selected"] unsignedIntegerValue]) {
            choice.wantsLayer = YES;
            choice.layer.cornerRadius = 10;
            choice.layer.backgroundColor = [NSColor.labelColor colorWithAlphaComponent:.12].CGColor;
        }
        [controller.view addSubview:choice];
    }
    self.picker = [NSPopover new];
    self.picker.contentViewController = controller;
    self.picker.appearance = self.panel.appearance;
    self.picker.behavior = NSPopoverBehaviorTransient;
    self.picker.delegate = self;
    NSRect rect = NSMakeRect([anchor[0] doubleValue], [anchor[1] doubleValue],
                             [anchor[2] doubleValue], [anchor[3] doubleValue]);
    [self.picker showRelativeToRect:rect ofView:self.web preferredEdge:NSMinXEdge];
    if (!self.picker.shown) {
        self.picker = nil;
        [self.web evaluateJavaScript:@"window.finishPicker(-1)" completionHandler:nil];
    }
}

- (void)finish:(NSString *)name index:(NSInteger)index {
    if (!self.completion && preparedSheet != self) return;
    // Clearing preparedSheet and unregistering the WebKit handler can drop
    // both owners before monitor and panel cleanup finishes.
    __attribute__((objc_precise_lifetime)) TBSpaceSheet *keepAlive = self;
    (void)keepAlive;
    if (preparedSheet == self) preparedSheet = nil;
    TBCompletion done = self.completion;
    self.completion = nil;
    self.picker.delegate = nil;
    [self.picker close];
    [self.web.configuration.userContentController removeScriptMessageHandlerForName:@"sheet"];
    if (self.monitor) [NSEvent removeMonitor:self.monitor];
    if (self.panel.sheetParent) [self.panel.sheetParent endSheet:self.panel];
    if (done) done(name.UTF8String, index);
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    if (!message.frameInfo.mainFrame) return;
    id body = message.body;
    if ([body isKindOfClass:NSDictionary.class]) {
        if (body[@"icons"]) {
            [self showPicker:body];
            return;
        }
        if (@available(macOS 26.0, *)) {
            NSGlassEffectView *confirm = (NSGlassEffectView *)self.actions.lastObject;
            NSButton *button = confirm.contentView;
            button.enabled = ![body[@"disabled"] boolValue];
            confirm.alphaValue = button.enabled ? 1 : .4;
        }
        return;
    }
    if (body == NSNull.null) [self finish:nil index:0];
    else if ([body isKindOfClass:NSArray.class] && [body count] == 2 &&
             [body[0] isKindOfClass:NSString.class] && [body[1] isKindOfClass:NSNumber.class])
        [self finish:body[0] index:[body[1] integerValue]];
}
- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)navigation {
    self.ready = YES;
    if (!self.completion) {
        if (preparedSheet == self) TBWaitForPaint(web, nil);
        return;
    }
    BOOL useGlass = NO;
    if (@available(macOS 26.0, *)) useGlass = YES;
    NSString *script = [NSString stringWithFormat:@"window.renderSheet(%@,%@)", self.request, useGlass ? @"true" : @"false"];
    [web evaluateJavaScript:script completionHandler:^(NSDictionary *size, NSError *error) {
        if (!self.completion) return;
        if (error || ![size isKindOfClass:NSDictionary.class] || !self.owner.visible || self.owner.attachedSheet) {
            [self finish:nil index:-1];
            return;
        }
        CGFloat width = [size[@"width"] doubleValue], height = [size[@"height"] doubleValue];
        if (!(width > 0 && height > 0)) {
            [self finish:nil index:-1];
            return;
        }
        // Glass casts its own shadow. Leave room on all sides so the sheet
        // bounds don't clip it to the four corners or add a second outline.
        CGFloat margin = useGlass ? 48 : 0;
        NSRect frame = NSMakeRect(margin, margin, width, height);
        self.panel = [[TBSpacePanel alloc] initWithContentRect:NSInsetRect(frame, -margin, -margin) styleMask:NSWindowStyleMaskBorderless
            backing:NSBackingStoreBuffered defer:NO];
        self.panel.opaque = NO;
        self.panel.backgroundColor = NSColor.clearColor;
        self.panel.hasShadow = !useGlass;
        self.panel.appearance = [NSAppearance appearanceNamed:[size[@"dark"] boolValue]
            ? NSAppearanceNameDarkAqua : NSAppearanceNameAqua];
        if (@available(macOS 26.0, *)) {
            NSGlassEffectView *glass = [[NSGlassEffectView alloc] initWithFrame:frame];
            glass.cornerRadius = 20;
            [self.panel.contentView addSubview:glass];
        } else {
            NSVisualEffectView *backdrop = [[NSVisualEffectView alloc]
                initWithFrame:frame];
            backdrop.material = NSVisualEffectMaterialPopover;
            backdrop.blendingMode = NSVisualEffectBlendingModeBehindWindow;
            backdrop.state = NSVisualEffectStateActive;
            backdrop.wantsLayer = YES;
            backdrop.layer.cornerRadius = 20;
            if (@available(macOS 10.15, *)) backdrop.layer.cornerCurve = kCACornerCurveContinuous;
            backdrop.layer.masksToBounds = YES;
            [self.panel.contentView addSubview:backdrop];
        }
        web.frame = frame;
        [self.panel.contentView addSubview:web];
        if (@available(macOS 26.0, *)) [self installActions:size[@"actions"] inFrame:frame];
        self.monitor = [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskKeyDown handler:^NSEvent *(NSEvent *event) {
            if (self.panel.isKeyWindow && (event.modifierFlags & (NSEventModifierFlagCommand | NSEventModifierFlagControl))
                && [event.charactersIgnoringModifiers.lowercaseString isEqualToString:@"w"]) {
                [self finish:nil index:0];
                return nil;
            }
            return event;
        }];
        TBWaitForPaint(web, ^(BOOL painted) {
            if (!self.completion) return;
            if (!painted || !self.owner.visible || self.owner.attachedSheet) {
                [self finish:nil index:-1];
                return;
            }
            [self.owner beginSheet:self.panel completionHandler:^(NSModalResponse __unused response) {
                [self finish:nil index:0];
            }];
            [self.panel makeFirstResponder:web];
            [web evaluateJavaScript:@"document.querySelector('input')?.focus();void 0" completionHandler:nil];
        });
    }];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web { [self finish:nil index:-1]; }
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    [self finish:nil index:-1];
}
- (void)webView:(WKWebView *)web didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    [self finish:nil index:-1];
}
@end

static TBSpaceSheet *prepareSheet(NSView *view) {
    TBSpaceSheet *sheet = [TBSpaceSheet new];
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
    [config.userContentController addScriptMessageHandler:sheet name:@"sheet"];
    sheet.web = [[WKWebView alloc] initWithFrame:NSMakeRect(0, 0, MIN(760, MAX(480, view.bounds.size.width - 96)), MIN(800, MAX(540, view.bounds.size.height - 96))) configuration:config];
    sheet.web.underPageBackgroundColor = NSColor.clearColor;
    sheet.web.navigationDelegate = sheet;
    [sheet.web setValue:@NO forKey:@"drawsBackground"];
    [sheet.web loadHTMLString:sheetDocument baseURL:nil];
    return sheet;
}

void tabbit_space_dialog(NSView *view, const char *html, const char *json, TBCompletion done) {
    if (html && *html) {
        NSString *document = [NSString stringWithUTF8String:html];
        if (![document isEqualToString:sheetDocument]) {
            [preparedSheet finish:nil index:-1];
            sheetDocument = document;
        }
    }
    if (!sheetDocument) { done(NULL, -1); return; }
    NSString *request = [NSString stringWithUTF8String:json];
    if ([request isEqualToString:@"{\"kind\":\"warm\"}"]) {
        if (!preparedSheet) preparedSheet = prepareSheet(view);
        done(NULL, 0);
        return;
    }
    TBSpaceSheet *sheet = preparedSheet ?: prepareSheet(view);
    preparedSheet = nil;
    sheet.owner = view.window;
    sheet.request = request;
    sheet.completion = done;
    if (sheet.ready) [sheet webView:sheet.web didFinishNavigation:nil];
    // Prepare the next isolated form once presentation is under way. A new
    // document keeps input, selection and picker callbacks local to each sheet.
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 350 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        if (!preparedSheet && view.window) preparedSheet = prepareSheet(view);
    });
}

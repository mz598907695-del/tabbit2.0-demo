#import <WebKit/WebKit.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>

static BOOL isWebsite(NSURL *url) {
    NSString *scheme = url.scheme.lowercaseString;
    return ([scheme isEqual:@"https"] || [scheme isEqual:@"http"]) &&
           url.host.length && !url.user && !url.password;
}

// Never use the shell's default data store for remote pages.
static WKWebsiteDataStore *profileStore(NSUUID *identifier) {
    if (@available(macOS 14.0, *)) return [WKWebsiteDataStore dataStoreForIdentifier:identifier];
    static NSMapTable *stores;
    if (!stores) stores = [NSMapTable strongToWeakObjectsMapTable];
    WKWebsiteDataStore *store = [stores objectForKey:identifier];
    if (!store) {
        store = WKWebsiteDataStore.nonPersistentDataStore;
        [stores setObject:store forKey:identifier];
    }
    return store;
}

@interface TBWebsite : NSObject <WKNavigationDelegate, WKUIDelegate>
@property(nonatomic,weak) WKWebView *owner;
@property(nonatomic,strong) WKWebView *web;
@property(nonatomic,strong) NSView *clip;
@property(nonatomic,copy) NSString *key;
@property(nonatomic,strong) NSURL *requested;
@property(nonatomic,strong) NSURL *failed;
@property(nonatomic,copy) NSString *icon;
@property(nonatomic) BOOL pending;
@property(nonatomic) BOOL secureFailure;
@property(nonatomic,strong) id shortcuts;
@end

@implementation TBWebsite
- (instancetype)initWithOwner:(WKWebView *)owner key:(NSString *)key store:(NSUUID *)store {
    if (!(self = [super init])) return nil;
    _owner = owner;
    _key = key;
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = profileStore(store);
    config.preferences.javaScriptCanOpenWindowsAutomatically = NO;
    _clip = [[NSView alloc] initWithFrame:NSMakeRect(0,0,900,600)];
    _clip.wantsLayer = YES;
    _web = [[WKWebView alloc] initWithFrame:_clip.bounds configuration:config];
    _web.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    _web.navigationDelegate = self;
    _web.UIDelegate = self;
    _web.allowsBackForwardNavigationGestures = YES;
    [_clip addSubview:_web];
    for (NSString *path in @[@"URL",@"title",@"canGoBack",@"canGoForward",@"loading"])
        [_web addObserver:self forKeyPath:path options:0 context:NULL];
    return self;
}

- (void)detach {
    if (self.shortcuts) [NSEvent removeMonitor:self.shortcuts];
    self.shortcuts = nil;
    [self.clip removeFromSuperview];
}

- (void)dealloc {
    if (_shortcuts) [NSEvent removeMonitor:_shortcuts];
    for (NSString *path in @[@"URL",@"title",@"canGoBack",@"canGoForward",@"loading"])
        [_web removeObserver:self forKeyPath:path];
    _web.navigationDelegate = nil;
    _web.UIDelegate = nil;
    [_web stopLoading];
    [_clip removeFromSuperview];
}

- (void)emit:(NSDictionary *)detail {
    if (!self.owner) return;
    NSMutableDictionary *payload = [detail mutableCopy];
    payload[@"key"] = self.key;
    NSData *json = [NSJSONSerialization dataWithJSONObject:payload options:0 error:nil];
    if (!json) return;
    // Keep all untrusted titles, links and metadata out of executable source.
    NSString *script = [NSString stringWithFormat:
        @"window.dispatchEvent(new CustomEvent('tabbit-site',{detail:JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('%@'),c=>c.charCodeAt(0))))}))",
        [json base64EncodedStringWithOptions:0]];
    [self.owner evaluateJavaScript:script completionHandler:nil];
}

- (void)report {
    if (self.pending) return;
    self.pending = YES;
    __weak TBWebsite *weak = self;
    dispatch_async(dispatch_get_main_queue(), ^{
        TBWebsite *page = weak;
        if (!page) return;
        page.pending = NO;
        WKWebView *web = page.web;
        NSURL *url = page.failed ?: web.URL ?: page.requested;
        if (!isWebsite(url)) return;
        NSString *title = !page.failed && web.title.length ? web.title : url.host;
        [page emit:@{@"url":url.absoluteString, @"title":[title substringToIndex:MIN(title.length,512)],
                     @"back":@(web.canGoBack), @"forward":@(web.canGoForward),
                     @"loading":@(web.loading), @"secureFailure":@(page.secureFailure), @"error":page.failed ? @YES : @NO, @"icon":page.icon ?: @""}];
    });
}
- (void)observeValueForKeyPath:(NSString *)path ofObject:(id)object change:(NSDictionary *)change context:(void *)context {
    [self report];
}

- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action
 decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    NSURL *url = action.request.URL;
    if (!action.targetFrame) {
        if (isWebsite(url) && self.clip.superview && action.navigationType == WKNavigationTypeLinkActivated)
            [self emit:@{@"open":url.absoluteString}];
        decide(WKNavigationActionPolicyCancel);
        return;
    }
    BOOL allowed = isWebsite(url) || (!action.targetFrame.mainFrame &&
        [@[@"about",@"data",@"blob"] containsObject:url.scheme.lowercaseString]);
    decide(allowed ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (void)webView:(WKWebView *)web didStartProvisionalNavigation:(WKNavigation *)navigation {
    self.failed = nil;
    self.secureFailure = NO;
    self.icon = nil;
    [self report];
}

- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)navigation {
    NSURL *url = web.URL;
    if (!isWebsite(url)) return;
    self.requested = url;
    [self report];
    NSString *script = @"document.querySelector('link[rel~=icon]')?.href || new URL('/favicon.ico',location.origin).href";
    __weak TBWebsite *weak = self;
    [web evaluateJavaScript:script completionHandler:^(id value, NSError *error) {
        TBWebsite *page = weak;
        if (error || ![page.web.URL isEqual:url] || ![value isKindOfClass:NSString.class] || [value length] > 2048) return;
        NSURL *icon = [NSURL URLWithString:value];
        if (isWebsite(icon)) { page.icon = icon.absoluteString; [page report]; }
    }];
}

- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    if (error.code == NSURLErrorCancelled || ([error.domain isEqual:WKErrorDomain] && error.code == 102)) return;
    NSURL *url = error.userInfo[NSURLErrorFailingURLErrorKey];
    self.secureFailure = [error.domain isEqual:NSURLErrorDomain] &&
        error.code <= NSURLErrorSecureConnectionFailed && error.code >= NSURLErrorClientCertificateRequired;
    self.failed = isWebsite(url) ? url : self.requested;
    [self report];
}
- (void)webView:(WKWebView *)web didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    [self webView:web didFailProvisionalNavigation:navigation withError:error];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web {
    self.failed = web.URL ?: self.requested;
    [self report];
}

- (void)preview {
    WKSnapshotConfiguration *config = [WKSnapshotConfiguration new];
    config.snapshotWidth = @480;
    __weak TBWebsite *weak = self;
    [self.web takeSnapshotWithConfiguration:config completionHandler:^(NSImage *image, NSError *error) {
        if (error || !image || !weak.owner) return;
        CGImageRef cg = [image CGImageForProposedRect:NULL context:nil hints:nil];
        if (!cg) return;
        NSBitmapImageRep *bitmap = [[NSBitmapImageRep alloc] initWithCGImage:cg];
        NSData *jpeg = [bitmap representationUsingType:NSBitmapImageFileTypeJPEG properties:@{NSImageCompressionFactor:@0.75}];
        if (jpeg) [weak emit:@{@"preview":[jpeg base64EncodedStringWithOptions:0]}];
    }];
}

- (void)place:(NSArray<NSNumber *> *)layout {
    WKWebView *owner = self.owner;
    NSRect bounds = owner.bounds;
    CGFloat w = NSWidth(bounds), h = NSHeight(bounds);
    CGFloat x = round(layout[0].doubleValue*w), y = round(layout[1].doubleValue*h);
    CGFloat width = round(layout[2].doubleValue*w)-x, height = round(layout[3].doubleValue*h)-y;
    if (width < 1 || height < 1) { [self detach]; return; }
    self.clip.frame = NSMakeRect(x, owner.flipped ? y : h-y-height, width, height);
    self.web.frame = self.clip.bounds;
    CGFloat top = MIN(layout[4].doubleValue, MIN(width,height)/2);
    CGFloat bottom = MIN(layout[5].doubleValue, MIN(width,height)/2);
    // Keep the existing square top edge in the side-by-side layout.
    CGMutablePathRef path = CGPathCreateMutable();
    CGPathMoveToPoint(path,NULL,0,height/2);
    CGPathAddArcToPoint(path,NULL,0,height,width,height,top);
    CGPathAddArcToPoint(path,NULL,width,height,width,0,top);
    CGPathAddArcToPoint(path,NULL,width,0,0,0,bottom);
    CGPathAddArcToPoint(path,NULL,0,0,0,height,bottom);
    CGPathCloseSubpath(path);
    CAShapeLayer *mask = [CAShapeLayer layer];
    mask.frame = self.clip.bounds;
    mask.path = path;
    CGPathRelease(path);
    self.clip.layer.mask = mask;
    if (self.clip.superview) return;
    [owner addSubview:self.clip];
    // A remote page has its own first responder. Forward only browser shortcuts
    // to the shell, leaving typing and ordinary page shortcuts in WebKit.
    __weak TBWebsite *weak = self;
    self.shortcuts = [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskKeyDown | NSEventMaskLeftMouseDown
        handler:^NSEvent *(NSEvent *event) {
            TBWebsite *page = weak;
            if (!page || event.window != page.web.window || !event.window) return event;
            if (event.type == NSEventTypeLeftMouseDown) {
                if (NSPointInRect([page.clip convertPoint:event.locationInWindow fromView:nil], page.clip.bounds))
                    [page.owner evaluateJavaScript:@"document.querySelector('.address-input')?.blur();window.dispatchEvent(new Event('tabbit-content-pointerdown'));void 0" completionHandler:nil];
                return event;
            }
            NSView *responder = (NSView *)event.window.firstResponder;
            if (![responder isKindOfClass:NSView.class] || ![responder isDescendantOf:page.web]) return event;
            NSUInteger flags = event.modifierFlags & (NSEventModifierFlagCommand | NSEventModifierFlagShift |
                                                       NSEventModifierFlagControl | NSEventModifierFlagOption);
            NSString *key = event.charactersIgnoringModifiers.lowercaseString;
            BOOL cmd = flags == NSEventModifierFlagCommand && [@[@"l",@"t",@"r"] containsObject:key];
            BOOL option = flags == NSEventModifierFlagOption && key.length == 1 && [@"s123456789" containsString:key];
            if (!cmd && !option) return event;
            if (!event.isARepeat) {
                if ([key isEqual:@"l"] || [key isEqual:@"t"]) [event.window makeFirstResponder:page.owner];
                [page emit:@{@"shortcut":key}];
            }
            return nil;
        }];
}
@end

void tabbit_browser_page(void *pointer, const char *json) {
    WKWebView *owner = (__bridge WKWebView *)pointer;
    NSDictionary *request = [NSJSONSerialization JSONObjectWithData:[NSData dataWithBytes:json length:strlen(json)] options:0 error:nil];
    if (![request isKindOfClass:NSDictionary.class]) return;
    NSString *key = request[@"key"], *action = request[@"action"];
    if (![key isKindOfClass:NSString.class] || ![action isKindOfClass:NSString.class]) return;
    static char pagesKey;
    NSMutableDictionary<NSString *,TBWebsite *> *pages = objc_getAssociatedObject(owner,&pagesKey);
    if (!pages) {
        pages = [NSMutableDictionary dictionary];
        objc_setAssociatedObject(owner,&pagesKey,pages,OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    }
    TBWebsite *page = pages[key];
    if ([action isEqual:@"close"]) {
        page.owner = nil;
        [page detach];
        [page.web stopLoading];
        [pages removeObjectForKey:key];
        return;
    }
    if ([action isEqual:@"preview"]) { [page preview]; return; }
    if ([action isEqual:@"hide"]) { [page detach]; return; }
    if ([action isEqual:@"load"]) {
        if (![request[@"url"] isKindOfClass:NSString.class] || ![request[@"store"] isKindOfClass:NSString.class]) return;
        NSURL *url = [NSURL URLWithString:request[@"url"]];
        NSUUID *store = [[NSUUID alloc] initWithUUIDString:request[@"store"]];
        if (!isWebsite(url) || !store) return;
        if (!page) pages[key] = page = [[TBWebsite alloc] initWithOwner:owner key:key store:store];
        page.requested = url;
        page.failed = nil;
        [page.web loadRequest:[NSURLRequest requestWithURL:url]];
    } else if ([action isEqual:@"frame"] && page) {
        NSArray *layout = request[@"layout"];
        if (![layout isKindOfClass:NSArray.class] || layout.count != 6) return;
        for (id n in layout) if (![n isKindOfClass:NSNumber.class]) return;
        for (TBWebsite *other in pages.allValues) if (other != page && other.clip.superview) [other detach];
        [page place:layout];
    } else if ([action isEqual:@"back"]) [page.web goBack];
    else if ([action isEqual:@"forward"]) [page.web goForward];
    else if ([action isEqual:@"reload"]) {
        if (page.failed) [page.web loadRequest:[NSURLRequest requestWithURL:page.failed]];
        else [page.web reload];
    }
}

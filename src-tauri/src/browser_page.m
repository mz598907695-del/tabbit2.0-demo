#import <WebKit/WebKit.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>

static BOOL isWebsite(NSURL *url) {
    NSString *scheme = url.scheme.lowercaseString;
    return ([scheme isEqual:@"https"] || [scheme isEqual:@"http"]) &&
           url.host.length && !url.user && !url.password;
}

static BOOL isEmptyPopup(NSURL *url) {
    return !url.absoluteString.length || [url.absoluteString isEqual:@"about:blank"];
}

// Keep all untrusted titles, links and filenames out of executable source.
static void sendBrowserEvent(WKWebView *owner, NSString *name, id payload) {
    NSData *json = [NSJSONSerialization dataWithJSONObject:payload options:NSJSONWritingFragmentsAllowed error:nil];
    if (!json) return;
    NSString *script = [NSString stringWithFormat:
        @"window.dispatchEvent(new CustomEvent('%@',{detail:JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('%@'),c=>c.charCodeAt(0))))}))",
        name, [json base64EncodedStringWithOptions:0]];
    [owner evaluateJavaScript:script completionHandler:nil];
}

#import "browser_download.h"
#import "browser_files.h"

// The desktop versions of Jike and WhatsApp check Safari's product version,
// which isn't the AppleWebKit build number in WKWebView's default user agent.
static NSString *safariVersion(void) {
    static NSString *version;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        NSURL *app = [NSWorkspace.sharedWorkspace URLForApplicationWithBundleIdentifier:@"com.apple.Safari"];
        NSString *value = app ? [[NSBundle bundleWithURL:app] objectForInfoDictionaryKey:@"CFBundleShortVersionString"] : nil;
        if ([value isKindOfClass:NSString.class] &&
            [value rangeOfString:@"^[0-9]+(\\.[0-9]+)*$" options:NSRegularExpressionSearch].location != NSNotFound)
            version = [value copy];
    });
    return version;
}

static NSString *siteUserAgent(NSURLRequest *request) {
    NSString *host = request.URL.host.lowercaseString;
    BOOL isXuecheng = [host isEqual:@"km.sankuai.com"];
    BOOL needsVersion = [host isEqual:@"web.okjike.com"] || [host isEqual:@"web.whatsapp.com"];
    if (!isXuecheng && !needsVersion && ![host isEqual:@"bilibili.com"] && ![host hasSuffix:@".bilibili.com"]) return nil;
    NSString *agent = [request valueForHTTPHeaderField:@"User-Agent"];
    if (!agent.length) return nil;
    // The new request can still carry our previous site's override.
    NSRange suffix = [agent rangeOfString:@" ((Version|Chrome)/[0-9.]+ )?Safari/[0-9.]+$" options:NSRegularExpressionSearch];
    if (suffix.location != NSNotFound) agent = [agent substringToIndex:suffix.location];
    NSRange version = [agent rangeOfString:@"(?<=AppleWebKit/)[0-9.]+" options:NSRegularExpressionSearch];
    if (version.location == NSNotFound) return nil;
    // Keep the WebKit base intact so subsequent sites can use their own suffix.
    if (isXuecheng) return [agent stringByAppendingString:@" Chrome/159.0.0.0 Safari/537.36"];
    if (needsVersion && safariVersion())
        return [agent stringByAppendingFormat:@" Version/%@ Safari/%@", safariVersion(), [agent substringWithRange:version]];
    return [agent stringByAppendingFormat:@" Safari/%@", [agent substringWithRange:version]];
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
@property(nonatomic,weak) TBWebsite *opener;
@property(nonatomic,weak) NSWindow *dialog;
@property(nonatomic,strong) WKWebView *web;
@property(nonatomic,strong) NSView *clip;
@property(nonatomic,copy) NSString *key;
@property(nonatomic,strong) NSURL *requested;
@property(nonatomic,strong) NSURL *fileAccess;
@property(nonatomic,copy) NSString *fileError;
@property(nonatomic,strong) NSURL *failed;
// A provisional failure is displayed by the shell and never enters WebKit's list.
@property(nonatomic,strong) WKBackForwardListItem *failureParent;
@property(nonatomic,strong) NSURL *retryForward;
@property(nonatomic,copy) NSString *icon;
@property(nonatomic,copy) NSString *previousHistoryAgent;
@property(nonatomic) BOOL pending;
@property(nonatomic) BOOL secureFailure;
@property(nonatomic,strong) id shortcuts;
@end

static NSMutableDictionary<NSString *,TBWebsite *> *browserPages(WKWebView *owner) {
    static char pagesKey;
    NSMutableDictionary *pages = objc_getAssociatedObject(owner,&pagesKey);
    if (!pages && owner) {
        pages = [NSMutableDictionary dictionary];
        objc_setAssociatedObject(owner,&pagesKey,pages,OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    }
    return pages;
}

@implementation TBWebsite
- (instancetype)initWithOwner:(WKWebView *)owner key:(NSString *)key store:(NSUUID *)store {
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = profileStore(store);
    config.preferences.javaScriptCanOpenWindowsAutomatically = NO;
    return [self initWithOwner:owner key:key configuration:config];
}

- (instancetype)initWithOwner:(WKWebView *)owner key:(NSString *)key configuration:(WKWebViewConfiguration *)config {
    if (!(self = [super init])) return nil;
    _owner = owner;
    _key = key;
    _clip = [[NSView alloc] initWithFrame:NSMakeRect(0,0,900,600)];
    _clip.wantsLayer = YES;
    TBPageWebView *view = [[TBPageWebView alloc] initWithFrame:_clip.bounds configuration:config];
    view.shell = owner;
    _web = view;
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
    if (self.dialog.sheetParent) [self.dialog.sheetParent endSheet:self.dialog returnCode:NSModalResponseCancel];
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
    sendBrowserEvent(self.owner, @"tabbit-site", payload);
}

- (BOOL)atFailureParent {
    return self.failureParent && self.web.backForwardList.currentItem == self.failureParent;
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
        if (!isWebsite(url) && !(page.requested.isFileURL && url.isFileURL)) return;
        NSString *fallback = url.isFileURL ? url.lastPathComponent : url.host;
        NSString *title = !page.failed && web.title.length ? web.title : fallback;
        BOOL atParent = page.atFailureParent;
        if (page.failureParent && !atParent && ![web.backForwardList.forwardList containsObject:page.failureParent]) {
            // A new branch superseded the failed URL, including history.pushState.
            page.failureParent = nil;
            page.retryForward = nil;
        }
        [page emit:@{@"url":url.absoluteString, @"title":[title substringToIndex:MIN(title.length,512)],
                     @"back":@(web.canGoBack || (atParent && page.failed)),
                     @"forward":@(atParent ? page.retryForward != nil : web.canGoForward),
                     @"loading":@(web.loading), @"secureFailure":@(page.secureFailure), @"error":page.failed ? @YES : @NO,
                     @"fileError":page.fileError ?: @"",
                     @"icon":(web.loading || page.failed) ? @"" : page.icon ?: @""}];
    });
}

- (void)loadFile:(NSURL *)url {
    // Resolve aliases at load time (including retry) so the URL and WebKit's
    // read grant agree even for paths such as /private/tmp and /tmp.
    NSURLComponents *parts = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
    parts.path = url.URLByResolvingSymlinksInPath.path;
    url = parts.URL;
    self.requested = url;
    self.fileAccess = fileReadAccess(url);
    self.failed = nil;
    self.fileError = nil;
    if (!self.fileAccess) {
        self.failed = url;
        self.fileError = @"文件不存在、无法读取或是文件夹";
        [self report];
        return;
    }
    [self.web loadFileURL:url allowingReadAccessToURL:self.fileAccess];
}
- (void)observeValueForKeyPath:(NSString *)path ofObject:(id)object change:(NSDictionary *)change context:(void *)context {
    [self report];
}

// Let WebKit perform the original navigation, including POST data and window.opener.
// A script may create an empty window first and supply its URL a moment later.
- (WKWebView *)webView:(WKWebView *)web createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration
    forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features {
    NSURL *url = action.request.URL;
    if (!self.owner || !self.clip.superview || action.targetFrame ||
        (!isWebsite(url) && !isEmptyPopup(url))) return nil;
    NSRange end = [self.key rangeOfString:@":" options:NSBackwardsSearch];
    NSString *scope = end.location == NSNotFound ? @"" : [self.key substringToIndex:NSMaxRange(end)];
    NSString *key = [scope stringByAppendingString:NSUUID.UUID.UUIDString.lowercaseString];
    TBWebsite *child = [[TBWebsite alloc] initWithOwner:self.owner key:key configuration:configuration];
    child.opener = self;
    browserPages(self.owner)[key] = child;
    __weak TBWebsite *weak = child;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 30 * NSEC_PER_SEC),dispatch_get_main_queue(),^{
        TBWebsite *page = weak;
        if (page && !page.requested) [browserPages(page.owner) removeObjectForKey:key];
    });
    return child.web;
}

- (void)webViewDidClose:(WKWebView *)web {
    if (!self.requested) [browserPages(self.owner) removeObjectForKey:self.key];
    else if (self.opener) [self emit:@{@"closePopup":@YES}];
}

- (void)showDialog:(NSString *)message frame:(WKFrameInfo *)frame
       cancellable:(BOOL)cancellable input:(NSTextField *)input completion:(void (^)(BOOL))complete {
    NSWindow *window = self.web.window;
    if (!window || window.attachedSheet || self.dialog) {
        complete(NO);
        return;
    }
    WKSecurityOrigin *origin = frame.securityOrigin;
    NSString *site = origin.host.length ? origin.host : @"网页";
    if (origin.port) site = [site stringByAppendingFormat:@":%ld", (long)origin.port];
    NSAlert *alert = [NSAlert new];
    alert.alertStyle = NSAlertStyleInformational;
    alert.messageText = site;
    alert.informativeText = message;
    [alert addButtonWithTitle:@"确定"];
    if (cancellable) [alert addButtonWithTitle:@"取消"].keyEquivalent = @"\e";
    if (input) {
        alert.accessoryView = input;
        alert.window.initialFirstResponder = input;
    }
    self.dialog = alert.window;
    __weak TBWebsite *weak = self;
    [alert beginSheetModalForWindow:window completionHandler:^(NSModalResponse result) {
        weak.dialog = nil;
        complete(result == NSAlertFirstButtonReturn);
    }];
}

- (void)webView:(WKWebView *)web runJavaScriptAlertPanelWithMessage:(NSString *)message
    initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(void))complete {
    [self showDialog:message frame:frame cancellable:NO input:nil completion:^(__unused BOOL ok) { complete(); }];
}

- (void)webView:(WKWebView *)web runJavaScriptConfirmPanelWithMessage:(NSString *)message
    initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(BOOL))complete {
    [self showDialog:message frame:frame cancellable:YES input:nil completion:complete];
}

- (void)webView:(WKWebView *)web runJavaScriptTextInputPanelWithPrompt:(NSString *)prompt defaultText:(NSString *)text
    initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(NSString *))complete {
    NSTextField *input = [[NSTextField alloc] initWithFrame:NSMakeRect(0,0,260,24)];
    input.stringValue = text ?: @"";
    [self showDialog:prompt frame:frame cancellable:YES input:input completion:^(BOOL ok) {
        complete(ok ? input.stringValue : nil);
    }];
}

- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action
 decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    NSURL *url = action.request.URL;
    if (self.requested.isFileURL) {
        BOOL local = canNavigateFile(url,self.fileAccess);
        BOOL link = action.navigationType == WKNavigationTypeLinkActivated && self.clip.superview;
        if (link && isWebsite(url) && (!action.targetFrame || action.targetFrame.mainFrame))
            sendBrowserEvent(self.owner, @"tabbit-open-website", url.absoluteString);
        else if (link && local && !action.targetFrame)
            sendLocalFiles(self.owner, @[url]);
        BOOL embedded = action.targetFrame && !action.targetFrame.mainFrame &&
            [@[@"about",@"data",@"blob"] containsObject:url.scheme.lowercaseString];
        decide((local && action.targetFrame) || embedded ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
        return;
    }
    if (@available(macOS 11.3, *)) {
        if (shouldDownloadAction(action)) {
            decide(web.window ? WKNavigationActionPolicyDownload : WKNavigationActionPolicyCancel);
            return;
        }
    }
    if (!action.targetFrame) {
        BOOL allow = self.clip.superview && (isWebsite(url) || isEmptyPopup(url));
        decide(allow ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
        return;
    }
    if (self.opener && !self.requested && action.targetFrame.mainFrame && isEmptyPopup(url)) {
        decide(WKNavigationActionPolicyAllow);
        return;
    }
    BOOL allowed = isWebsite(url) || (!action.targetFrame.mainFrame &&
        [@[@"about",@"data",@"blob"] containsObject:url.scheme.lowercaseString]);
    if (allowed && action.targetFrame.mainFrame) {
        if (self.opener && !self.requested) {
            self.requested = url;
            [self.opener emit:@{@"open":url.absoluteString, @"child":self.key}];
        }
        NSString *agent = siteUserAgent(action.request);
        NSString *previous = web.customUserAgent ?: @"";
        self.previousHistoryAgent = nil;
        if (![previous isEqualToString:agent ?: @""]) {
            if (action.navigationType == WKNavigationTypeBackForward) self.previousHistoryAgent = previous;
            web.customUserAgent = agent;
        }
    }
    decide(allowed ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (NSWindow *)downloadWindow {
    // A fast attachment may arrive before the shell places a brand-new tab.
    return self.web.window ?: (!self.web.backForwardList.currentItem ? self.owner.window : nil);
}

- (void)webView:(WKWebView *)web decidePolicyForNavigationResponse:(WKNavigationResponse *)response
    decisionHandler:(void (^)(WKNavigationResponsePolicy))decide {
    if (self.requested.isFileURL && response.isForMainFrame && !response.canShowMIMEType) {
        self.failed = response.response.URL;
        self.fileError = @"暂不支持预览此文件格式";
        [self report];
        decide(WKNavigationResponsePolicyCancel);
        return;
    }
    if (@available(macOS 11.3, *)) {
        if (shouldDownloadResponse(response)) {
            decide(self.downloadWindow ? WKNavigationResponsePolicyDownload : WKNavigationResponsePolicyCancel);
            return;
        }
    }
    decide(response.canShowMIMEType ? WKNavigationResponsePolicyAllow : WKNavigationResponsePolicyCancel);
}

- (void)webView:(WKWebView *)web navigationAction:(WKNavigationAction *)action
    didBecomeDownload:(WKDownload *)download API_AVAILABLE(macos(11.3)) {
    handleBrowserDownload(download,web.window);
}

- (void)webView:(WKWebView *)web navigationResponse:(WKNavigationResponse *)response
    didBecomeDownload:(WKDownload *)download API_AVAILABLE(macos(11.3)) {
    handleBrowserDownload(download,self.downloadWindow);
    if (response.isForMainFrame && !web.backForwardList.currentItem) {
        if (self.opener) [self webViewDidClose:web];
        else [self emit:@{@"downloadOnly":@YES}];
    }
}

- (void)webView:(WKWebView *)web didCommitNavigation:(WKNavigation *)navigation {
    self.icon = nil;
    // A page restored from the back/forward cache can retain the previous
    // navigator.userAgent. Reapply the change once the restored document is active.
    if (self.previousHistoryAgent == nil) return;
    NSString *agent = web.customUserAgent;
    web.customUserAgent = self.previousHistoryAgent;
    web.customUserAgent = agent;
    self.previousHistoryAgent = nil;
}

- (void)webView:(WKWebView *)web didStartProvisionalNavigation:(WKNavigation *)navigation {
    self.failed = nil;
    self.secureFailure = NO;
    [self report];
}

- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)navigation {
    NSURL *url = web.URL;
    if (self.fileAccess && url.isFileURL) {
        self.requested = url;
        [self report];
        return;
    }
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

- (void)recordFailure:(NSError *)error provisional:(BOOL)provisional {
    // Switching a provisional navigation to WKDownload interrupts the frame
    // using the legacy WebKitErrorDomain, even on current WKWebView.
    if (error.code == NSURLErrorCancelled ||
        (error.code == 102 && ([error.domain isEqual:@"WebKitErrorDomain"] || [error.domain isEqual:WKErrorDomain]))) return;
    NSURL *url = error.userInfo[NSURLErrorFailingURLErrorKey];
    self.secureFailure = [error.domain isEqual:NSURLErrorDomain] &&
        error.code <= NSURLErrorSecureConnectionFailed && error.code >= NSURLErrorClientCertificateRequired;
    self.failed = isWebsite(url) || canNavigateFile(url,self.fileAccess) ? url : self.requested;
    WKBackForwardListItem *current = self.web.backForwardList.currentItem;
    self.failureParent = provisional && ![current.URL isEqual:self.failed] ? current : nil;
    self.retryForward = nil;
    [self report];
}
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    [self recordFailure:error provisional:YES];
}
- (void)webView:(WKWebView *)web didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    [self recordFailure:error provisional:NO];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web {
    self.failureParent = nil;
    self.retryForward = nil;
    self.failed = web.URL ?: self.requested;
    [self report];
}

- (void)goBack {
    if (self.failed && self.atFailureParent) {
        self.retryForward = self.failed;
        self.failed = nil;
        self.secureFailure = NO;
        self.requested = self.failureParent.URL;
        [self report];
        return;
    }
    [self.web goBack];
}

- (void)goForward {
    if (self.retryForward && self.atFailureParent) {
        if (self.retryForward.isFileURL) { [self loadFile:self.retryForward]; return; }
        [self.web loadRequest:[NSURLRequest requestWithURL:self.retryForward]];
        return;
    }
    [self.web goForward];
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
    if ([action isEqual:@"pickFiles"]) { pickLocalFiles(owner); return; }
    NSMutableDictionary<NSString *,TBWebsite *> *pages = browserPages(owner);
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
    if ([action isEqual:@"loadFile"]) {
        NSURL *url = localFileURL(request[@"url"]);
        if (!url) return;
        page.owner = nil;
        [page detach];
        WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
        configuration.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = NO;
        pages[key] = page = [[TBWebsite alloc] initWithOwner:owner key:key configuration:configuration];
        [page loadFile:url];
    } else if ([action isEqual:@"load"]) {
        if (![request[@"url"] isKindOfClass:NSString.class] || ![request[@"store"] isKindOfClass:NSString.class]) return;
        NSURL *url = [NSURL URLWithString:request[@"url"]];
        NSUUID *store = [[NSUUID alloc] initWithUUIDString:request[@"store"]];
        if (!isWebsite(url) || !store) return;
        // Home belongs to the shell. A new URL entered there replaces the old
        // forward branch, while using the same space's website data store.
        if (!page || page.requested.isFileURL || [request[@"fromHome"] isEqual:@YES]) {
            page.owner = nil;
            [page detach];
            pages[key] = page = [[TBWebsite alloc] initWithOwner:owner key:key store:store];
        }
        page.requested = url;
        page.failed = nil;
        [page.web loadRequest:[NSURLRequest requestWithURL:url]];
    } else if ([action isEqual:@"frame"] && page) {
        NSArray *layout = request[@"layout"];
        if (![layout isKindOfClass:NSArray.class] || layout.count != 6) return;
        for (id n in layout) if (![n isKindOfClass:NSNumber.class]) return;
        for (TBWebsite *other in pages.allValues) if (other != page && other.clip.superview) [other detach];
        [page place:layout];
    } else if ([action isEqual:@"back"]) [page goBack];
    else if ([action isEqual:@"forward"]) [page goForward];
    else if ([action isEqual:@"reload"]) {
        if (page.failed.isFileURL) [page loadFile:page.failed];
        else if (page.failed) [page.web loadRequest:[NSURLRequest requestWithURL:page.failed]];
        else [page.web reload];
    }
}

#import <WebKit/WebKit.h>

// A file URL is accepted only by the shell's explicit loadFile command.
// Keep URL fragments (e.g. #page=3) separate from literal filename characters.
static NSURL *localFileURL(NSString *address) {
    if (![address isKindOfClass:NSString.class]) return nil;
    NSURLComponents *parts = [NSURLComponents componentsWithString:address];
    if (![parts.scheme.lowercaseString isEqual:@"file"] || parts.host.length ||
        parts.user || parts.password || parts.port || ![parts.path hasPrefix:@"/"] ||
        [parts.path hasPrefix:@"//"] || [parts.percentEncodedPath containsString:@"%00"] ||
        [parts.percentEncodedPath localizedCaseInsensitiveContainsString:@"%2f"]) return nil;
    if ([parts.path hasPrefix:@"/~/"])
        parts.path = [NSHomeDirectory() stringByAppendingPathComponent:[parts.path substringFromIndex:3]];
    return parts.URL;
}

static NSURL *fileReadAccess(NSURL *file) {
    NSFileManager *manager = NSFileManager.defaultManager;
    NSDictionary *attrs = [manager attributesOfItemAtPath:file.path error:nil];
    if (![attrs.fileType isEqual:NSFileTypeRegular] || ![manager isReadableFileAtPath:file.path]) return nil;
    // HTML previews often ship with sibling stylesheets, images and scripts.
    // All other previews need access only to the file the user opened.
    if ([@[@"html",@"htm",@"xhtml"] containsObject:file.pathExtension.lowercaseString]) {
        NSURL *directory = file.URLByDeletingLastPathComponent;
        if (directory.pathComponents.count > 2 && ![directory.path isEqual:NSHomeDirectory()])
            return directory;
    }
    return file;
}

static BOOL canNavigateFile(NSURL *target, NSURL *access) {
    if (!access || !target.isFileURL || target.host.length) return NO;
    NSURL *resolved = target.URLByResolvingSymlinksInPath;
    if ([resolved.path isEqual:access.path]) return YES;
    return access.hasDirectoryPath && [resolved.path hasPrefix:[access.path stringByAppendingString:@"/"]];
}

static void sendLocalFiles(WKWebView *owner, NSArray<NSURL *> *files) {
    NSMutableArray *urls = [NSMutableArray array];
    for (NSURL *file in files) {
        NSURL *url = file.filePathURL;
        if (url.isFileURL && !url.host.length) [urls addObject:url.absoluteString];
    }
    if (urls.count) sendBrowserEvent(owner, @"tabbit-local-files", urls);
}

static void pickLocalFiles(WKWebView *owner) {
    if (!owner.window || owner.window.attachedSheet) return;
    NSOpenPanel *panel = [NSOpenPanel openPanel];
    panel.title = @"打开本地文件";
    panel.canChooseDirectories = NO;
    panel.canChooseFiles = YES;
    panel.allowsMultipleSelection = YES;
    __weak WKWebView *weak = owner;
    [panel beginSheetModalForWindow:owner.window completionHandler:^(NSModalResponse result) {
        if (result == NSModalResponseOK) sendLocalFiles(weak, panel.URLs);
    }];
}

// The embedded page is a separate drag destination from the Tauri shell.
// Give WebKit first refusal for file inputs and page-defined drop targets.
@interface TBPageWebView : WKWebView
@property(nonatomic,weak) WKWebView *shell;
@property(nonatomic) BOOL openDrop;
@end

@implementation TBPageWebView
- (NSDragOperation)operation:(NSDragOperation)operation forDrag:(id<NSDraggingInfo>)info {
    self.openDrop = operation == NSDragOperationNone && !info.draggingSource &&
        [info.draggingPasteboard canReadObjectForClasses:@[NSURL.class]
            options:@{NSPasteboardURLReadingFileURLsOnlyKey:@YES}];
    return self.openDrop ? NSDragOperationCopy : operation;
}
- (NSDragOperation)draggingEntered:(id<NSDraggingInfo>)info {
    return [self operation:[super draggingEntered:info] forDrag:info];
}
- (NSDragOperation)draggingUpdated:(id<NSDraggingInfo>)info {
    return [self operation:[super draggingUpdated:info] forDrag:info];
}
- (BOOL)prepareForDragOperation:(id<NSDraggingInfo>)info {
    return self.openDrop || [super prepareForDragOperation:info];
}
- (BOOL)performDragOperation:(id<NSDraggingInfo>)info {
    if (!self.openDrop) return [super performDragOperation:info];
    self.openDrop = NO;
    NSArray *urls = [info.draggingPasteboard readObjectsForClasses:@[NSURL.class]
        options:@{NSPasteboardURLReadingFileURLsOnlyKey:@YES}];
    sendLocalFiles(self.shell, urls);
    return urls.count > 0;
}
@end

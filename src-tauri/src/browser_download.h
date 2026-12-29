#import <WebKit/WebKit.h>
#import <objc/runtime.h>

static BOOL isDownloadURL(NSURL *url) {
    NSString *scheme = url.scheme.lowercaseString;
    return isWebsite(url) || [scheme isEqual:@"blob"] || [scheme isEqual:@"data"];
}

static BOOL shouldDownloadAction(WKNavigationAction *action) {
    if (@available(macOS 11.3, *))
        return action.shouldPerformDownload && isDownloadURL(action.request.URL);
    return NO;
}

static BOOL shouldDownloadResponse(WKNavigationResponse *response) {
    NSURLResponse *resource = response.response;
    if (!isDownloadURL(resource.URL)) return NO;
    if ([resource isKindOfClass:NSHTTPURLResponse.class]) {
        NSHTTPURLResponse *http = (NSHTTPURLResponse *)resource;
        if (http.statusCode < 200 || http.statusCode >= 300) return NO;
        NSString *header = [http valueForHTTPHeaderField:@"Content-Disposition"];
        NSString *type = [header componentsSeparatedByString:@";"].firstObject;
        if ([[type.lowercaseString stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet]
             isEqual:@"attachment"]) return YES;
    }
    return !response.canShowMIMEType;
}

static char browserDownloadKey;

API_AVAILABLE(macos(11.3))
@interface TBBrowserDownload : NSObject <WKDownloadDelegate>
@property(nonatomic,weak) NSWindow *window;
@property(nonatomic,strong) NSURL *destination;
@property(nonatomic,strong) NSURL *stagingFile;
@property(nonatomic,strong) NSDictionary *originalAttributes;
@end

@implementation TBBrowserDownload
- (void)finish:(WKDownload *)download error:(NSError *)error {
    if (self.stagingFile) {
        [NSFileManager.defaultManager removeItemAtURL:self.stagingFile.URLByDeletingLastPathComponent error:nil];
        self.stagingFile = nil;
    }
    if (error && self.window && !([error.domain isEqual:NSURLErrorDomain] && error.code == NSURLErrorCancelled)) {
        NSAlert *alert = [NSAlert new];
        alert.messageText = @"下载失败";
        alert.informativeText = error.localizedDescription;
        [alert beginSheetModalForWindow:self.window completionHandler:nil];
    }
    objc_setAssociatedObject(download, &browserDownloadKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
}

- (void)download:(WKDownload *)download willPerformHTTPRedirection:(NSHTTPURLResponse *)response
      newRequest:(NSURLRequest *)request decisionHandler:(void (^)(WKDownloadRedirectPolicy))decide {
    decide(isWebsite(request.URL) ? WKDownloadRedirectPolicyAllow : WKDownloadRedirectPolicyCancel);
}

- (void)download:(WKDownload *)download decideDestinationUsingResponse:(NSURLResponse *)response
    suggestedFilename:(NSString *)filename completionHandler:(void (^)(NSURL *))complete {
    NSWindow *window = self.window;
    if (!window) {
        [self finish:download error:nil];
        complete(nil);
        return;
    }
    NSSavePanel *panel = [NSSavePanel savePanel];
    NSString *name = [filename.lastPathComponent stringByReplacingOccurrencesOfString:@":" withString:@"-"];
    panel.nameFieldStringValue = name.length && ![name hasPrefix:@"."] && ![name isEqual:@"/"] ? name : @"下载文件";
    panel.extensionHidden = NO;
    panel.canCreateDirectories = YES;
    [panel beginSheetModalForWindow:window completionHandler:^(NSModalResponse result) {
        if (result != NSModalResponseOK || !self.window || !panel.URL.isFileURL) {
            [self finish:download error:nil];
            complete(nil);
            return;
        }
        // WKDownload requires a new file. Keep the user-approved destination
        // untouched until WebKit finishes writing on the same volume.
        NSFileManager *files = NSFileManager.defaultManager;
        self.destination = panel.URL;
        self.originalAttributes = [files attributesOfItemAtPath:self.destination.path error:nil];
        NSError *error = nil;
        NSURL *directory = [files URLForDirectory:NSItemReplacementDirectory inDomain:NSUserDomainMask
                                 appropriateForURL:self.destination.URLByDeletingLastPathComponent create:YES error:&error];
        if (!directory) {
            [self finish:download error:error];
            complete(nil);
            return;
        }
        self.stagingFile = [directory URLByAppendingPathComponent:self.destination.lastPathComponent];
        complete(self.stagingFile);
    }];
}

- (void)downloadDidFinish:(WKDownload *)download {
    NSFileManager *files = NSFileManager.defaultManager;
    NSError *error = nil;
    NSDictionary *current = [files attributesOfItemAtPath:self.destination.path error:nil];
    if ([current[NSFileType] isEqual:NSFileTypeRegular] && [current isEqual:self.originalAttributes]) {
        [files replaceItemAtURL:self.destination withItemAtURL:self.stagingFile backupItemName:nil
                        options:NSFileManagerItemReplacementUsingNewMetadataOnly resultingItemURL:nil error:&error];
    } else {
        // Moving without replacement also protects new or modified files.
        [files moveItemAtURL:self.stagingFile toURL:self.destination error:&error];
    }
    [self finish:download error:error];
}

- (void)download:(WKDownload *)download didFailWithError:(NSError *)error resumeData:(NSData *)data {
    [self finish:download error:error];
}
@end

static void handleBrowserDownload(WKDownload *download, NSWindow *window) API_AVAILABLE(macos(11.3)) {
    if (!window) {
        [download cancel:nil];
        return;
    }
    TBBrowserDownload *handler = [TBBrowserDownload new];
    handler.window = window;
    // WebKit holds its delegate weakly. Retain it for this transfer only.
    objc_setAssociatedObject(download, &browserDownloadKey, handler, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    download.delegate = handler;
}

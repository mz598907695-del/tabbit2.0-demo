#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#import <objc/runtime.h>

static const CGFloat barPadding = 3;

// AppKit's standard toolbar bezel follows the intrinsic label size, even
// when the stack allocates a taller hit area. Paint the entire hit area.
@interface TBOverviewButton : NSButton
@property(nonatomic) BOOL hovered;
@end

@implementation TBOverviewButton
// Ignore symbol-specific optical insets when sizing the hover capsule.
- (NSEdgeInsets)alignmentRectInsets { return NSEdgeInsetsMake(0, 0, 0, 0); }

- (instancetype)initWithFrame:(NSRect)frame {
    if (!(self = [super initWithFrame:frame])) return nil;
    [self addTrackingArea:[[NSTrackingArea alloc] initWithRect:NSZeroRect
        options:NSTrackingMouseEnteredAndExited | NSTrackingActiveInActiveApp | NSTrackingInVisibleRect
        owner:self userInfo:nil]];
    return self;
}

- (void)mouseEntered:(NSEvent *)event {
    self.hovered = YES;
    self.needsDisplay = YES;
}

- (void)mouseExited:(NSEvent *)event {
    self.hovered = NO;
    self.needsDisplay = YES;
}

- (void)drawRect:(NSRect)rect {
    if (self.enabled && (self.hovered || self.highlighted)) {
        CGFloat radius = NSHeight(self.bounds) / 2;
        [[NSColor.labelColor colorWithAlphaComponent:self.highlighted ? .15 : .08] setFill];
        [[NSBezierPath bezierPathWithRoundedRect:self.bounds xRadius:radius yRadius:radius] fill];
    }
    [super drawRect:rect];
}
@end

// A floating AppKit toolbar inside the existing window. An NSWindow toolbar
// would move the traffic lights and change the browser's content layout.
@interface TBOverviewToolbar : NSStackView
@property(nonatomic, weak) WKWebView *owner;
@end

@implementation TBOverviewToolbar
- (void)activate:(NSButton *)sender {
    NSString *action = sender.identifier;
    if (![@[@"create", @"edit", @"clean", @"undo", @"exit"] containsObject:action]) return;
    // Report the actual button center in viewport fractions, regardless of
    // backing scale or WebView zoom. AppKit's origin may be at the bottom.
    NSRect bounds = self.owner.bounds;
    NSRect rect = [sender convertRect:sender.bounds toView:self.owner];
    CGFloat x = (NSMidX(rect) - NSMinX(bounds)) / NSWidth(bounds);
    CGFloat y = (NSMidY(rect) - NSMinY(bounds)) / NSHeight(bounds);
    NSString *script = [NSString stringWithFormat:
        @"window.dispatchEvent(new CustomEvent('tabbit-overview-action',{detail:{action:'%@',x:%f,y:%f}}))",
        action, x, self.owner.flipped ? y : 1 - y];
    [self.owner evaluateJavaScript:script completionHandler:nil];
}

- (void)addItem:(NSDictionary *)item height:(CGFloat)height {
    NSString *action = item[@"action"];
    BOOL exit = [action isEqualToString:@"exit"];
    NSString *title = exit ? [@"Esc  " stringByAppendingString:item[@"label"]] : item[@"label"];
    TBOverviewButton *button = [[TBOverviewButton alloc] initWithFrame:NSZeroRect];
    button.title = title;
    button.target = self;
    button.action = @selector(activate:);
    button.identifier = action;
    button.bezelStyle = NSBezelStyleToolbar;
    button.bordered = NO;
    [(NSButtonCell *)button.cell setHighlightsBy:NSContentsCellMask];
    button.contentTintColor = [item[@"disabled"] boolValue] ? NSColor.disabledControlTextColor : NSColor.labelColor;
    button.font = [NSFont systemFontOfSize:12 weight:NSFontWeightMedium];
    button.enabled = ![item[@"disabled"] boolValue];
    if (exit) {
        button.keyEquivalent = @"\033";
        button.keyEquivalentModifierMask = 0;
    } else {
        button.image = [NSImage imageWithSystemSymbolName:item[@"symbol"] accessibilityDescription:nil];
        button.imagePosition = NSImageLeading;
        button.imageHugsTitle = YES;
    }
    [self addArrangedSubview:button];
    CGFloat width = ceil(button.fittingSize.width) + 18;
    if ([action isEqual:@"clean"] || [action isEqual:@"undo"]) width = MAX(110, width);
    [button.widthAnchor constraintEqualToConstant:width].active = YES;
    [button.heightAnchor constraintEqualToConstant:height - 2 * barPadding].active = YES;
}
@end

static NSView *installOverviewBar(WKWebView *owner, NSArray *actions, const double *layout) {
    CGFloat scale = NSWidth(owner.bounds) / layout[2];
    CGFloat topInset = layout[0] * scale;
    CGFloat barHeight = layout[1] * scale;
    TBOverviewToolbar *controls = [TBOverviewToolbar new];
    controls.owner = owner;
    controls.orientation = NSUserInterfaceLayoutOrientationHorizontal;
    controls.alignment = NSLayoutAttributeCenterY;
    controls.spacing = 2;
    controls.edgeInsets = NSEdgeInsetsMake(barPadding, barPadding, barPadding, barPadding);
    controls.detachesHiddenViews = NO;
    [controls setAccessibilityRole:NSAccessibilityToolbarRole];
    [controls setAccessibilityLabel:@"空间操作"];
    for (NSDictionary *item in actions) [controls addItem:item height:barHeight];

    NSView *bar;
    if (@available(macOS 26.0, *)) {
        NSGlassEffectView *glass = [NSGlassEffectView new];
        glass.style = NSGlassEffectViewStyleRegular;
        glass.cornerRadius = barHeight / 2;
        glass.contentView = controls;
        bar = glass;
    } else {
        NSVisualEffectView *effect = [NSVisualEffectView new];
        effect.material = NSVisualEffectMaterialPopover;
        effect.blendingMode = NSVisualEffectBlendingModeWithinWindow;
        effect.wantsLayer = YES;
        effect.layer.cornerRadius = barHeight / 2;
        effect.layer.masksToBounds = YES;
        controls.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
        controls.frame = effect.bounds;
        [effect addSubview:controls];
        bar = effect;
    }
    bar.translatesAutoresizingMaskIntoConstraints = NO;
    [owner.superview addSubview:bar positioned:NSWindowAbove relativeTo:owner];
    [NSLayoutConstraint activateConstraints:@[
        [bar.centerXAnchor constraintEqualToAnchor:owner.centerXAnchor],
        [bar.topAnchor constraintEqualToAnchor:owner.topAnchor constant:topInset],
        [bar.widthAnchor constraintEqualToConstant:ceil(controls.fittingSize.width)],
        [bar.heightAnchor constraintEqualToConstant:barHeight],
    ]];
    return bar;
}

void tabbit_overview_toolbar(void *pointer, const char *items, const double *layout) {
    static char toolbarKey;
    WKWebView *owner = (__bridge WKWebView *)pointer;
    NSView *toolbar = objc_getAssociatedObject(owner, &toolbarKey);
    [toolbar removeFromSuperview];
    if (!items || !layout || layout[2] <= 0 || !owner.superview) {
        objc_setAssociatedObject(owner, &toolbarKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        return;
    }

    NSData *data = [NSData dataWithBytes:items length:strlen(items)];
    NSArray *actions = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    toolbar = installOverviewBar(owner, actions, layout);
    objc_setAssociatedObject(owner, &toolbarKey, toolbar, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
}

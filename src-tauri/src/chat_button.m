#import <Cocoa/Cocoa.h>
#import <objc/runtime.h>

// WebKit owns focus, accessibility, and activation. Only the material and
// label are drawn above it, so clicks still dismiss menus and blur the address.
@interface TBChatSurface : NSView
@property(nonatomic, strong) NSButton *label;
@property(nonatomic, strong) NSView *material;
@end

@implementation TBChatSurface
- (NSView *)hitTest:(NSPoint)point { return nil; }
- (instancetype)initWithFrame:(NSRect)frame {
    if (!(self = [super initWithFrame:frame])) return nil;
    _label = [NSButton buttonWithTitle:@"Chat" target:nil action:nil];
    _label.bordered = NO;
    _label.font = [NSFont systemFontOfSize:12 weight:NSFontWeightMedium];
    if (@available(macOS 10.14, *)) _label.contentTintColor = NSColor.labelColor;
    _label.accessibilityElement = NO;
    _label.refusesFirstResponder = YES;
    _label.frame = self.bounds;
    _label.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    if (@available(macOS 26.0, *)) {
        NSGlassEffectView *glass = [[NSGlassEffectView alloc] initWithFrame:self.bounds];
        glass.contentView = _label;
        _material = glass;
    } else {
        NSVisualEffectView *effect = [[NSVisualEffectView alloc] initWithFrame:self.bounds];
        effect.blendingMode = NSVisualEffectBlendingModeWithinWindow;
        effect.material = NSVisualEffectMaterialPopover;
        effect.wantsLayer = YES;
        effect.layer.masksToBounds = YES;
        [effect addSubview:_label];
        _material = effect;
    }
    _material.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    [self addSubview:_material];
    return self;
}
@end

void tabbit_chat_button(void *pointer, const double *layout, const unsigned char *svg, size_t length) {
    static char key;
    NSView *owner = (__bridge NSView *)pointer;
    TBChatSurface *surface = objc_getAssociatedObject(owner, &key);
    if (!layout || !owner.superview) {
        [surface removeFromSuperview];
        objc_setAssociatedObject(owner, &key, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        return;
    }

    CGFloat scale = NSWidth(owner.bounds) / layout[4];
    CGFloat height = layout[3] * scale;
    CGFloat top = layout[1] * scale;
    NSRect rect = NSMakeRect(layout[0] * scale, owner.flipped ? top : NSHeight(owner.bounds) - top - height,
                             layout[2] * scale, height);
    rect = [owner convertRect:rect toView:owner.superview];
    if (!surface) {
        surface = [[TBChatSurface alloc] initWithFrame:rect];
        NSImage *image = [[NSImage alloc] initWithData:[NSData dataWithBytes:svg length:length]];
        image.template = YES;
        surface.label.image = image;
        surface.label.imageHugsTitle = YES;
        objc_setAssociatedObject(owner, &key, surface, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        [owner.superview addSubview:surface positioned:NSWindowAbove relativeTo:owner];
    }
    surface.frame = rect;
    surface.label.imagePosition = layout[2] <= layout[3] ? NSImageOnly : NSImageLeading;
    surface.label.image.size = NSMakeSize(16 * scale, 16 * scale);
    surface.label.font = [NSFont systemFontOfSize:12 * scale weight:NSFontWeightMedium];
    if (@available(macOS 26.0, *)) {
        ((NSGlassEffectView *)surface.material).cornerRadius = height / 2;
    } else {
        surface.material.layer.cornerRadius = height / 2;
    }
}

// Option+S can produce "ß" on macOS. Match the physical key in both web views.
export function spaceShortcut(event: KeyboardEvent) {
  if (!event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.isComposing) return null;
  if (event.code === 'KeyS') return 'overview';
  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
  return digit ? Number(digit[1]) : null;
}

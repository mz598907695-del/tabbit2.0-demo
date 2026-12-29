// The switcher clips to the sidebar and the menu can live in a separate WebView.
export function spaceTooltipCenter(button: HTMLButtonElement, tooltip: HTMLElement) {
  const bounds = button.parentElement!.getBoundingClientRect();
  const left = Math.max(0, bounds.left) + 8;
  const right = Math.min(window.innerWidth, bounds.right) - 8;
  tooltip.style.maxWidth = `${right - left}px`;
  const half = tooltip.getBoundingClientRect().width / 2;
  const rect = button.getBoundingClientRect();
  return Math.max(left + half, Math.min(rect.left + rect.width / 2, right - half));
}

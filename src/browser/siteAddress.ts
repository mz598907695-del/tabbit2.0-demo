// Address-bar input is the only place that may turn plain text into a search.
export function websiteURL(input:string):string | null {
  try {
    const url = new URL(input);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

export function resolveAddress(input:string):string | null {
  const value = input.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return websiteURL(value);
  const local = /^(localhost|127(?:\.\d+){3}|\[::1\])($|[:/?#])/i.test(value);
  if (local || /^[^\s:/?#]+\.\S+$/u.test(value) || /^\[[0-9a-f:]+\]/i.test(value))
    return websiteURL((local ? 'http://' : 'https://') + value);
  if (/^[a-z][\w+.-]*:/i.test(value)) return null;
  return 'https://www.bing.com/search?q=' + encodeURIComponent(value);
}

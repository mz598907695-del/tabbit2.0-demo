// Address-bar input is the only place that may turn plain text into a search.
export function websiteURL(input:string):string | null {
  try {
    const url = new URL(input);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

// Only explicit file opens and address-bar input may use local paths.
export function localFileURL(input:string):string | null {
  try {
    let value = input.trim();
    if (value.includes('\0')) return null;
    if (/^(?:\/(?!\/)|~\/)/.test(value)) {
      // Keep literal %, # and ? in filenames. The native app expands /~/.
      const path = value.startsWith('~/') ? '/' + value : value;
      value = 'file://' + path.split('/').map(encodeURIComponent).join('/');
    }
    if (!/^file:\/\/(?:localhost)?\/(?!\/)/i.test(value) || /[\\\r\n\t]/.test(value)) return null;
    const url = new URL(value);
    if (url.host || url.pathname.startsWith('//') || /%2f/i.test(url.pathname)) return null;
    if (decodeURIComponent(url.pathname).includes('\0')) return null;
    if (/^file:\/\/(?:localhost)?\/~\//i.test(value) && !url.pathname.startsWith('/~/')) return null;
    return url.href;
  } catch { return null; }
}

export function resolveAddress(input:string):string | null {
  const value = input.trim();
  if (!value) return null;
  // Even malformed or unsupported paths must never fall back to web search.
  if (/^(?:file\s*:|~[^\s/]*\/|\.{0,2}[\\/])/i.test(value)) return localFileURL(value);
  if (/^https?:\/\//i.test(value)) return websiteURL(value);
  const search = () => 'https://www.bing.com/search?q=' + encodeURIComponent(value);
  // Allow known search operators without forwarding URL credentials or custom schemes.
  if (/^(?:site|filetype|intitle|inurl|intext|before|after):(?!\/\/|\S*@)/i.test(value)) return search();
  // URL treats decimals like 1.5 as shortened IP addresses. Keep full IPv4 literals.
  const ipv4 = /^\d+(?:\.\d+){3}$/.test(value);
  if (!ipv4 && /^[\w+-]+(?:\.\d+)+(?:[-+][\w-]+(?:\.\d+)*)?$/.test(value)) return search();
  const local = /^(localhost|127(?:\.\d+){3}|\[::1\])($|[:/?#])/i.test(value);
  if (local || /^[^\s:/?#]+\.\S+$/u.test(value) || /^\[[0-9a-f:]+\]/i.test(value))
    return websiteURL((local ? 'http://' : 'https://') + value);
  if (/^[a-z][\w+.-]*:/i.test(value)) return null;
  return search();
}

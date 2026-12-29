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

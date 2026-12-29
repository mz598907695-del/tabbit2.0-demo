// Local tabs use the eight file-reference icons, including for HTML with a <link rel="icon">.
const byExtension = new Map<string, string>();
for (const [kind, extensions] of Object.entries({
  code: 'html htm xhtml md markdown json js mjs cjs ts tsx jsx css xml',
  document: 'doc docx',
  spreadsheet: 'xls xlsx xlsm csv',
  presentation: 'pdf ppt pptx',
  image: 'png jpg jpeg webp gif svg avif bmp ico tiff tif heic heif',
  ebook: 'epub',
  text: 'txt',
})) {
  for (const ext of extensions.split(' ')) byExtension.set(ext, '/file-icons/' + kind + '.svg');
}

export function fileIcon(url:string):string {
  const fallback = '/file-icons/generic.svg';
  try {
    const {protocol, pathname} = new URL(url);
    if (protocol !== 'file:') return fallback;
    const name = decodeURIComponent(pathname.slice(pathname.lastIndexOf('/') + 1));
    const dot = name.lastIndexOf('.');
    return dot > 0 ? byExtension.get(name.slice(dot + 1).toLowerCase()) ?? fallback : fallback;
  } catch {
    return fallback;
  }
}

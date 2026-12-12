export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function parsePages(value: string, count: number) {
  if (!value.trim()) throw new Error('Enter page numbers, for example 1, 3-5.');
  const pages = new Set<number>();
  for (const part of value.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error('Use page numbers or ranges, for example 1, 3-5.');
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start < 1 || end > count || start > end) throw new Error(`Pages must be between 1 and ${count}, in ascending ranges.`);
    for (let i = start; i <= end; i++) pages.add(i - 1);
  }
  return [...pages];
}

export function transformText(id: string, text: string, mode = 'encode'): string {
  if (id === 'word-counter') {
    const words = text.trim() ? text.trim().split(/\s+/u).length : 0;
    return `${words} words\n${[...text].length} characters\n${text ? text.split(/\r\n|\r|\n/).length : 0} lines\n~${Math.ceil(words / 200)} min reading time`;
  }
  if (id === 'json-formatter') return JSON.stringify(JSON.parse(text), null, 2);
  if (id === 'url-encoder') return mode === 'encode' ? encodeURIComponent(text) : decodeURIComponent(text);
  if (id === 'base64') {
    if (mode === 'decode') return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(text.trim()), c => c.charCodeAt(0)));
    return btoa(Array.from(new TextEncoder().encode(text), byte => String.fromCharCode(byte)).join(''));
  }
  throw new Error('Unknown text tool.');
}

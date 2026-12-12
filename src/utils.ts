export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isBoundedString(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max;
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function parsePages(value: string, count: number) {
  if (!value.trim()) throw new Error('Enter page numbers, for example 1, 3-5.');
  const pages = new Set<number>();
  for (const part of value.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match)
      throw new Error('Use page numbers or ranges, for example 1, 3-5.');
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start < 1 || end > count || start > end)
      throw new Error(
        `Pages must be between 1 and ${count}, in ascending ranges.`,
      );
    for (let i = start; i <= end; i++) pages.add(i - 1);
  }
  return [...pages];
}

export function transformText(
  id: string,
  text: string,
  mode = 'encode',
): string {
  if (id === 'text-case') {
    if (mode === 'upper') return text.toUpperCase();
    if (mode === 'lower') return text.toLowerCase();
    if (mode === 'title')
      return text
        .toLowerCase()
        .replace(
          /(^|[^\p{L}\p{N}])(\p{L})/gu,
          (_, prefix: string, letter: string) => prefix + letter.toUpperCase(),
        );
    throw new Error('Choose an uppercase, lowercase, or title case operation.');
  }
  if (id === 'duplicate-lines') {
    const lines = text.split(/\r\n|\r|\n/);
    const seen = new Set<string>();
    return lines
      .filter((line) => {
        const key = mode === 'ignore-case' ? line.toLowerCase() : line;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .join('\n');
  }
  if (id === 'word-counter') {
    const words = text.trim() ? text.trim().split(/\s+/u).length : 0;
    return `${words} words\n${[...text].length} characters\n${text ? text.split(/\r\n|\r|\n/).length : 0} lines\n~${Math.ceil(words / 200)} min reading time`;
  }
  if (id === 'json-formatter') return JSON.stringify(JSON.parse(text), null, 2);
  if (id === 'url-encoder')
    return mode === 'encode'
      ? encodeURIComponent(text)
      : decodeURIComponent(text);
  if (id === 'base64') {
    if (mode === 'decode')
      return new TextDecoder('utf-8', { fatal: true }).decode(
        Uint8Array.from(atob(text.trim()), (c) => c.charCodeAt(0)),
      );
    return btoa(
      Array.from(new TextEncoder().encode(text), (byte) =>
        String.fromCharCode(byte),
      ).join(''),
    );
  }
  throw new Error('Unknown text tool.');
}

export function validateTrim(start: string, end: string, duration?: number) {
  if (!start.trim() || !end.trim())
    throw new Error('Enter both start and end times in seconds.');
  const from = Number(start);
  const to = Number(end);
  if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to <= from)
    throw new Error(
      'Start must be non-negative and end must be greater than start.',
    );
  if (duration !== undefined && to > duration)
    throw new Error(
      `End time must not exceed the file duration (${duration.toFixed(2)} seconds).`,
    );
  return { start: from, duration: to - from };
}

export function cropRectangle(
  width: number,
  height: number,
  values: (number | string)[],
) {
  if (values.some((value) => String(value).trim() === ''))
    throw new Error('Enter all four crop percentages.');
  const [x, y, w, h] = values.map(Number);
  if (
    ![x, y, w, h].every(Number.isFinite) ||
    x < 0 ||
    y < 0 ||
    w <= 0 ||
    h <= 0 ||
    x + w > 100 ||
    y + h > 100
  )
    throw new Error(
      'Crop percentages must describe a non-empty rectangle inside the image (0-100%).',
    );
  const left = Math.floor((width * x) / 100);
  const top = Math.floor((height * y) / 100);
  const right = Math.floor((width * (x + w)) / 100);
  const bottom = Math.floor((height * (y + h)) / 100);
  if (right <= left || bottom <= top)
    throw new Error(
      'The crop is smaller than one pixel. Increase its width or height.',
    );
  return { x: left, y: top, width: right - left, height: bottom - top };
}

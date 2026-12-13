import type { Mark, Rectangle } from './types/editor.ts';

export function markBounds(
  mark: Mark,
  aspect = 1,
  textWidth?: number,
): Rectangle {
  if (
    mark.kind === 'image' ||
    mark.kind === 'rectangle' ||
    mark.kind === 'ellipse'
  )
    return mark.rectangle;
  if (mark.kind === 'text')
    return {
      ...mark.point,
      width: Math.max(
        0.005,
        textWidth ?? (mark.size * mark.text.length * 0.6) / aspect,
      ),
      height: mark.size * 1.2,
    };
  if (!mark.points.length) throw new Error('The drawing has no points.');
  const x = Math.min(...mark.points.map((point) => point.x)),
    y = Math.min(...mark.points.map((point) => point.y));
  return {
    x,
    y,
    width: Math.max(
      0.005,
      Math.max(...mark.points.map((point) => point.x)) - x,
    ),
    height: Math.max(
      0.005,
      Math.max(...mark.points.map((point) => point.y)) - y,
    ),
  };
}

export function transformMark(
  mark: Mark,
  from: Rectangle,
  to: Rectangle,
): Mark {
  if (
    ![
      to.x,
      to.y,
      to.width,
      to.height,
      from.x,
      from.y,
      from.width,
      from.height,
    ].every(Number.isFinite) ||
    from.width <= 0 ||
    from.height <= 0 ||
    to.width <= 0 ||
    to.height <= 0
  )
    throw new Error(
      'Object position and dimensions must be valid numbers with a positive width and height.',
    );
  const width = Math.min(1, to.width),
    height = Math.min(1, to.height);
  const rectangle = {
    x: Math.max(0, Math.min(1 - width, to.x)),
    y: Math.max(0, Math.min(1 - height, to.y)),
    width,
    height,
  };
  if (
    mark.kind === 'image' ||
    mark.kind === 'rectangle' ||
    mark.kind === 'ellipse'
  )
    return { ...mark, rectangle };
  const scaleX = width / from.width,
    scaleY = height / from.height;
  const size = Math.max(
    0.002,
    Math.min(0.2, mark.size * Math.min(scaleX, scaleY)),
  );
  if (mark.kind === 'text')
    return {
      ...mark,
      point: { x: rectangle.x, y: rectangle.y },
      size: Math.max(0.002, Math.min(0.2, mark.size * scaleY)),
    };
  return {
    ...mark,
    size,
    points: mark.points.map((point) => ({
      x: rectangle.x + (point.x - from.x) * scaleX,
      y: rectangle.y + (point.y - from.y) * scaleY,
    })),
  };
}

export async function loadMarkImage(file: File): Promise<Mark> {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 5 * 1024 ** 2
  )
    throw new Error('Choose a JPG, PNG, or WebP overlay up to 5 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    if (
      Math.max(bitmap.width, bitmap.height) > 4096 ||
      bitmap.width * bitmap.height > 16_000_000
    )
      throw new Error(
        'Image overlays are limited to 4096 pixels per side and 16 megapixels.',
      );
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image overlay canvas is unavailable.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const dataURL = canvas.toDataURL('image/png');
    const image = new Image();
    image.src = dataURL;
    await image.decode();
    return {
      id: crypto.randomUUID(),
      kind: 'image',
      rectangle: { x: 0.1, y: 0.1, width: 0.25, height: 0.25 },
      dataURL,
      image,
      color: '#000000',
      size: 0.005,
    };
  } finally {
    bitmap.close();
  }
}

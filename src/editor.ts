import type { ImageEdits, Mark, Point, Rectangle } from './types/editor.ts';

export function selectionRectangle(start: Point, end: Point): Rectangle {
  const x = Math.max(0, Math.min(1, Math.min(start.x, end.x)));
  const y = Math.max(0, Math.min(1, Math.min(start.y, end.y)));
  return {
    x,
    y,
    width: Math.max(0, Math.min(1, Math.max(start.x, end.x)) - x),
    height: Math.max(0, Math.min(1, Math.max(start.y, end.y)) - y),
  };
}

export function imageDimensions(
  width: number,
  height: number,
  edits: ImageEdits,
) {
  const { crop } = edits;
  if (
    ![
      width,
      height,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      edits.width,
    ].every(Number.isFinite) ||
    width < 1 ||
    height < 1 ||
    crop.x < 0 ||
    crop.y < 0 ||
    crop.width <= 0 ||
    crop.height <= 0 ||
    crop.x + crop.width > 1.000001 ||
    crop.y + crop.height > 1.000001 ||
    !Number.isInteger(edits.width) ||
    edits.width < 1 ||
    ![0, 90, 180, 270].includes(edits.rotation)
  )
    throw new Error(
      'Choose a valid crop, pixel width, and quarter-turn rotation.',
    );
  const drawWidth = edits.width;
  const drawHeight = Math.max(
    1,
    Math.round((height * crop.height * drawWidth) / (width * crop.width)),
  );
  const output = {
    width: edits.rotation % 180 ? drawHeight : drawWidth,
    height: edits.rotation % 180 ? drawWidth : drawHeight,
    drawWidth,
    drawHeight,
  };
  if (
    output.width > 8192 ||
    output.height > 8192 ||
    output.width * output.height > 32_000_000
  )
    throw new Error(
      'Output is limited to 8192 pixels per side and 32 megapixels.',
    );
  return output;
}

export function paintMarks(
  context: CanvasRenderingContext2D,
  marks: Mark[],
  width: number,
  height: number,
) {
  for (const mark of marks) {
    context.save();
    context.fillStyle = mark.color;
    context.strokeStyle = mark.color;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    if (mark.kind === 'text') {
      context.font = `${mark.size * height}px sans-serif`;
      context.textBaseline = 'top';
      context.fillText(mark.text, mark.point.x * width, mark.point.y * height);
    } else if (mark.kind === 'image') {
      const r = mark.rectangle;
      context.drawImage(
        mark.image,
        r.x * width,
        r.y * height,
        r.width * width,
        r.height * height,
      );
    } else if (mark.kind === 'rectangle' || mark.kind === 'ellipse') {
      const r = mark.rectangle;
      context.lineWidth = Math.max(1, mark.size * height);
      context.beginPath();
      if (mark.kind === 'rectangle')
        context.rect(
          r.x * width,
          r.y * height,
          r.width * width,
          r.height * height,
        );
      else
        context.ellipse(
          (r.x + r.width / 2) * width,
          (r.y + r.height / 2) * height,
          (r.width * width) / 2,
          (r.height * height) / 2,
          0,
          0,
          Math.PI * 2,
        );
      if (mark.filled) context.fill();
      context.stroke();
    } else {
      context.globalAlpha = mark.kind === 'highlight' ? 0.3 : 1;
      context.lineWidth = Math.max(1, mark.size * height);
      context.beginPath();
      mark.points.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x * width, point.y * height);
        else context.lineTo(point.x * width, point.y * height);
      });
      context.stroke();
    }
    context.restore();
  }
}

export async function exportCanvas(
  canvas: HTMLCanvasElement,
  format: string,
  quality = 0.8,
) {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, format, quality),
  );
  if (!blob || blob.type !== format)
    throw new Error('Your browser cannot export the selected image format.');
  return blob;
}

export function renderImage(
  image: ImageBitmap,
  edits: ImageEdits,
  format: string,
  maximum?: number,
) {
  if (
    ![edits.brightness, edits.contrast, edits.saturation].every(
      (value) => Number.isFinite(value) && value >= 0 && value <= 200,
    )
  )
    throw new Error('Image adjustments must be between 0 and 200 percent.');
  const dimensions = imageDimensions(image.width, image.height, edits);
  const scale = maximum
    ? Math.min(1, maximum / Math.max(dimensions.width, dimensions.height))
    : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(dimensions.width * scale));
  canvas.height = Math.max(1, Math.round(dimensions.height * scale));
  const context = canvas.getContext('2d');
  if (!context)
    throw new Error('Your browser does not support canvas editing.');
  if (format === 'image/jpeg') {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  const { crop } = edits;
  context.save();
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((edits.rotation * Math.PI) / 180);
  context.scale(edits.flipX ? -1 : 1, edits.flipY ? -1 : 1);
  const filters = {
    none: '',
    grayscale: 'grayscale(1)',
    sepia: 'sepia(1)',
    vintage: 'sepia(0.4) saturate(0.8)',
  };
  if (edits.filter && !Object.hasOwn(filters, edits.filter))
    throw new Error('Choose a supported photo filter.');
  context.filter = `brightness(${edits.brightness}%) contrast(${edits.contrast}%) saturate(${edits.saturation}%) ${filters[edits.filter ?? 'none']}`;
  context.drawImage(
    image,
    crop.x * image.width,
    crop.y * image.height,
    crop.width * image.width,
    crop.height * image.height,
    (-dimensions.drawWidth * scale) / 2,
    (-dimensions.drawHeight * scale) / 2,
    dimensions.drawWidth * scale,
    dimensions.drawHeight * scale,
  );
  context.restore();
  paintMarks(context, edits.marks, canvas.width, canvas.height);
  return canvas;
}

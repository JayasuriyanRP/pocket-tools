import { parsePages } from './utils.ts';
import type { Tool } from './catalog.ts';

export interface Options {
  format: string;
  quality: number;
  width: number | string;
  pages: string;
  videoWidth: number;
  crf: number;
}

export interface OutputFile {
  name: string;
  blob: Blob;
  originalSize?: number;
}

async function imageBlob(file: File, { format = 'image/webp', quality = 0.8, width = 0 }: { format?: string; quality?: number; width?: number } = {}) {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width || image.width;
    canvas.height = Math.max(1, Math.round(image.height * canvas.width / image.width));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser does not support image processing.');
    if (format === 'image/jpeg') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, format, quality));
    if (!blob || blob.type !== format) throw new Error('Your browser cannot export the selected image format.');
    return blob;
  } finally {
    image.close();
  }
}

export async function processFiles(tool: Tool, files: File[], options: Options, report: (status: string) => void, registerCancel: (cancel: (() => void) | null) => void): Promise<OutputFile[]> {
  if (!files.length) throw new Error('Choose at least one file.');
  const id = tool.id;
  if (id.startsWith('image-')) {
    const output = [];
    for (const [index, file] of files.entries()) {
      report(`Processing image ${index + 1} of ${files.length}...`);
      const blob = await imageBlob(file, { ...options, width: Number(options.width) });
      output.push({ name: `${file.name.replace(/\.[^.]+$/, '')}-${id === 'image-resizer' ? 'resized' : 'optimized'}.${options.format.split('/')[1].replace('jpeg', 'jpg')}`, blob, originalSize: file.size });
    }
    return output;
  }
  if (id.startsWith('pdf-') || id === 'images-pdf') {
    const { PDFDocument } = await import('pdf-lib');
    const document = await PDFDocument.create();
    for (const [index, file] of files.entries()) {
      report(`Reading file ${index + 1} of ${files.length}...`);
      if (id === 'images-pdf') {
        const blob = await imageBlob(file, { format: 'image/png' });
        const image = await document.embedPng(await blob.arrayBuffer());
        const page = document.addPage([image.width, image.height]);
        page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
      } else {
        const source = await PDFDocument.load(await file.arrayBuffer());
        const indices = id === 'pdf-extract' ? parsePages(options.pages, source.getPageCount()) : source.getPageIndices();
        for (const page of await document.copyPages(source, indices)) document.addPage(page);
      }
    }
    return [{ name: id === 'pdf-extract' ? 'extracted-pages.pdf' : id === 'images-pdf' ? 'images.pdf' : 'merged.pdf', blob: new Blob([new Uint8Array(await document.save())], { type: 'application/pdf' }) }];
  }
  if (id.startsWith('video-')) {
    if (files[0].size > 200 * 1024 ** 2) throw new Error('Video files are limited to 200 MB to protect browser memory. Try a smaller file.');
    const { FFmpeg } = await import('@ffmpeg/ffmpeg');
    const ffmpeg = new FFmpeg();
    registerCancel(() => ffmpeg.terminate());
    try {
      report('Loading video engine (~32 MB on first use)...');
      ffmpeg.on('progress', ({ progress }) => report(`Processing video... ${Math.min(99, Math.max(0, Math.round(progress * 100)))}%`));
      await ffmpeg.load({
        coreURL: new URL('ffmpeg/ffmpeg-core.js', document.baseURI).href,
        wasmURL: new URL('ffmpeg/ffmpeg-core.wasm', document.baseURI).href,
      });
      const extension = files[0].name.split('.').pop()?.replace(/[^a-z0-9]/gi, '') || 'mp4';
      const input = `input.${extension}`;
      await ffmpeg.writeFile(input, new Uint8Array(await files[0].arrayBuffer()));
      const audio = id === 'video-audio';
      const output = audio ? 'audio.mp3' : 'compressed.mp4';
      const args = audio
        ? ['-i', input, '-vn', '-c:a', 'libmp3lame', '-b:a', '128k', output]
        : ['-i', input, '-vf', `scale=w='min(${options.videoWidth},iw)':h=-2`, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(options.crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', output];
      report('Processing video... This can take several minutes.');
      if (await ffmpeg.exec(args) !== 0) throw new Error('Video processing failed. The file may use an unsupported codec, be damaged, or have no audio track.');
      const bytes = await ffmpeg.readFile(output);
      if (!(bytes instanceof Uint8Array)) throw new Error('The video engine returned an invalid output.');
      return [{ name: output, blob: new Blob([new Uint8Array(bytes)], { type: audio ? 'audio/mpeg' : 'video/mp4' }), originalSize: files[0].size }];
    } finally {
      ffmpeg.terminate();
      registerCancel(null);
    }
  }
  throw new Error('Unknown file tool.');
}

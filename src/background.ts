import type { Options, OutputFile } from './processing.ts';

export interface BackgroundRequest {
  file: File;
  runtimeURL: string;
}

export type BackgroundResponse =
  | { type: 'progress'; status: string }
  | { type: 'result'; blob: Blob }
  | { type: 'error'; message: string };

export async function removeBackground(
  file: File,
  options: Options,
  report: (status: string) => void,
  registerCancel: (cancel: (() => void) | null) => void,
): Promise<OutputFile[]> {
  if (file.size > 20 * 1024 ** 2)
    throw new Error('Background-removal images are limited to 20 MB.');
  const image = await createImageBitmap(file);
  try {
    if (image.width > 4096 || image.height > 4096)
      throw new Error(
        'Resize your image to at most 4096 pixels per side before removing its background.',
      );
  } finally {
    image.close();
  }
  report('Loading AI model (~44 MB) and inference engine on first use...');
  const worker = new Worker(
    new URL('./background.worker.ts', import.meta.url),
    { type: 'module' },
  );
  try {
    const cutout = await new Promise<Blob>((resolve, reject) => {
      registerCancel(() => {
        worker.terminate();
        reject(new Error('Background removal cancelled.'));
      });
      worker.onerror = (event) =>
        reject(
          new Error(event.message || 'The background-removal worker failed.'),
        );
      worker.onmessage = ({ data }: MessageEvent<BackgroundResponse>) => {
        if (data.type === 'progress') report(data.status);
        else if (data.type === 'error') reject(new Error(data.message));
        else resolve(data.blob);
      };
      worker.postMessage({
        file,
        runtimeURL: new URL('onnx/', document.baseURI).href,
      } satisfies BackgroundRequest);
    });
    let blob = cutout;
    if (options.background === 'color') {
      const subject = await createImageBitmap(cutout);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = subject.width;
        canvas.height = subject.height;
        const context = canvas.getContext('2d');
        if (!context)
          throw new Error('Your browser cannot render the background.');
        context.fillStyle = options.backgroundColor;
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(subject, 0, 0);
        const rendered = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/png'),
        );
        if (!rendered)
          throw new Error('Your browser could not export the image.');
        blob = rendered;
      } finally {
        subject.close();
      }
    }
    return [
      { name: `${file.name.replace(/\.[^.]+$/, '')}-no-background.png`, blob },
    ];
  } finally {
    worker.terminate();
    registerCancel(null);
  }
}

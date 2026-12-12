import { env, pipeline } from '@huggingface/transformers';
import type { BackgroundRequest, BackgroundResponse } from './background.ts';

function send(message: BackgroundResponse) {
  self.postMessage(message);
}

self.onmessage = async ({ data }: MessageEvent<BackgroundRequest>) => {
  try {
    env.allowLocalModels = false;
    if (!env.backends.onnx.wasm)
      throw new Error('The browser inference engine is unavailable.');
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.proxy = false;
    env.backends.onnx.wasm.wasmPaths = data.runtimeURL;
    const segmenter = await pipeline(
      'background-removal',
      'onnx-community/ormbg-ONNX',
      {
        revision: '034e2d884afbab897e10e78fc5bb566b29533fd6',
        device: 'wasm',
        dtype: 'q8',
        progress_callback: (progress) => {
          if (progress.status === 'progress')
            send({
              type: 'progress',
              status: `Downloading AI model... ${Math.round(progress.progress)}%`,
            });
        },
      },
    );
    try {
      send({
        type: 'progress',
        status: 'Removing background locally... This may take a minute.',
      });
      const image = await segmenter(data.file);
      const blob: unknown = await image.toBlob('image/png');
      if (!(blob instanceof Blob))
        throw new Error('The model did not return a valid image.');
      send({ type: 'result', blob });
    } finally {
      await segmenter.dispose();
    }
  } catch (error) {
    send({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};

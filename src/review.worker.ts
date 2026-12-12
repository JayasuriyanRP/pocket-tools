import { env, pipeline } from '@huggingface/transformers';
import type { ReviewRequest, ReviewResponse } from './achievements.ts';

function send(message: ReviewResponse) {
  self.postMessage(message);
}
self.onmessage = async ({ data }: MessageEvent<ReviewRequest>) => {
  try {
    env.allowLocalModels = false;
    if (!env.backends.onnx.wasm)
      throw new Error('The browser inference engine is unavailable.');
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.proxy = false;
    env.backends.onnx.wasm.wasmPaths = data.runtimeURL;
    const generator = await pipeline(
      'text-generation',
      'HuggingFaceTB/SmolLM2-360M-Instruct',
      {
        revision: 'a10cc1512eabd3dde888204e902eca88bddb4951',
        dtype: 'q4',
        device: 'wasm',
        progress_callback: (progress) => {
          if (progress.status === 'progress')
            send({
              type: 'progress',
              status: `Downloading local AI: ${progress.file} (${Math.round(progress.progress)}%)`,
            });
        },
      },
    );
    try {
      send({
        type: 'progress',
        status:
          'Writing your review locally. Keep this tab open; CPU inference can take several minutes.',
      });
      const prompt = generator.tokenizer.apply_chat_template(
        [{ role: 'user', content: data.prompt }],
        { tokenize: false, add_generation_prompt: true },
      );
      const result = await generator(prompt, {
        max_new_tokens: 128,
        do_sample: false,
        repetition_penalty: 1.1,
        no_repeat_ngram_size: 3,
        return_full_text: false,
      });
      const output = result[0];
      if (
        !output ||
        !('generated_text' in output) ||
        typeof output.generated_text !== 'string' ||
        !output.generated_text.trim()
      )
        throw new Error(
          'The model returned an empty or unsupported review. Try again.',
        );
      send({ type: 'result', text: output.generated_text.trim() });
    } finally {
      await generator.dispose();
    }
  } catch (error) {
    send({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};

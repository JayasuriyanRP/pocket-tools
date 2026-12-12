# Pocket Tools

An original, privacy-first React + TypeScript/TSX toolkit for GitHub Pages. Inspired by the idea of a browser utility directory, not a copy of any existing site's content or design.

## Tools

- Batch image compression, resizing, JPG/PNG/WebP conversion, percentage-based cropping, clockwise rotation, and text watermarking; image previews and ZIP downloads.
- AI background removal: transparent or solid-color PNG, original-resolution before/after previews, no watermark.
- PDF merge, page extraction, one-file-per-page splitting, selected-page rotation, page removal, and images to PDF.
- Video compression, accurate trimming, MP4 (H.264/AAC) and WebM (VP8/Opus) conversion, and audio extraction using single-threaded FFmpeg WebAssembly.
- Audio trimming and conversion to MP3, WAV, or M4A.
- QR code PNG generation with configurable size and error correction.
- Word counts, JSON formatting, Unicode Base64, URL encoding/decoding, Unicode-aware case conversion, and duplicate-line removal.
- ZIP archives (DEFLATE) and individual GZIP compression.
- Search, category filters, and locally saved favorites.

Files are processed on-device. No upload endpoints, analytics, accounts, or API keys. GitHub Pages serves the app and inference engines; Google Fonts serves fonts and receives standard network request metadata. Hugging Face serves model downloads and receives request metadata, never your image. Image output can be larger than the original, especially PNG, and the UI reports this honestly. JPEG replaces transparency with white. PDF compression is not included: reliable visual recompression requires a different pipeline. Encrypted PDFs are unsupported; merging/extraction does not preserve digital signatures.

Video and audio processing downloads approximately 32 MB on first use. The engine is self-hosted, single-threaded, and does not require cross-origin isolation headers unavailable on GitHub Pages. Input is capped at 200 MB; actual memory and codec limitations depend on the browser. Use a desktop browser and keep the tab open. Compression is not guaranteed to reduce already optimized videos.

Trim start/end times are in seconds and must be within the input duration. Trimming re-encodes rather than doing keyframe-only stream copies. PDF rotation is clockwise and adds to existing page rotation; page removal cannot leave an empty PDF. Cropping uses original-image percentages. Duplicate-line removal preserves whitespace and keeps the first occurrence. QR generation never navigates to or fetches the encoded URL. GZIP requires the browser's `CompressionStream` API. Archive inputs are limited to 200 MB total.

Background removal is optimized for people and portraits. It uses a pinned [ORMBG ONNX model](https://huggingface.co/onnx-community/ormbg-ONNX) (Apache-2.0), [Transformers.js](https://github.com/huggingface/transformers.js) (Apache-2.0), and [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT). The model is approximately 44 MB; the inference runtime downloads separately. Browser caching avoids repeated model downloads when available. Images are limited to 20 MB and 4096 pixels per side. Inference runs in a cancellable, single-threaded worker without cross-origin isolation. Model predictions can miss fine hair, translucent objects, or busy backgrounds; no perfect-result guarantee is made.

## My Day

Open **My Day** from the sidebar or visit `https://jayasuriyanrp.github.io/pocket-tools/#my-day`. Each calendar date has its own tasks with priorities, completion progress, top goal, notes, mood, and original motivational quote.

Edits save automatically to this browser's local storage on this device. Reopening the page in the same browser and profile restores your data. There is no account, upload, or cloud sync. Private browsing, clearing site data, or changing browser/profile can remove or hide your planner. Export JSON backups regularly.

JSON import validates the backup format and asks for confirmation before replacing all saved days. Unsupported or corrupt data is rejected without overwriting stored data. If storage is blocked or full, changes stay in memory and a visible warning asks you to export before leaving. Backups are limited to 10 MB; each day supports up to 200 tasks, a 400-character goal, and 10,000-character notes.

If another tab changes or clears planner storage, editing pauses without discarding this view. Export it if needed, then reload to use the latest saved data.

## Development

Requires Node.js 24 and npm.

```sh
npm ci
npm run dev
npm test
npm run typecheck
npm run build
npm run preview
```

Build/dev scripts copy the installed FFmpeg and ONNX runtime assets into ignored public directories. Runtime libraries are bundled locally; PDF, video, and AI engines load only when needed. FFmpeg includes GPL components such as libx264; review the upstream [FFmpeg.wasm licensing](https://github.com/ffmpegwasm/ffmpeg.wasm#license) before redistribution.

## GitHub Pages

Push to `main` in `JayasuriyanRP/pocket-tools`, then select **Settings → Pages → Source → GitHub Actions**. The included workflow tests, builds, and deploys the site. Relative asset URLs support a project subpath.

Expected URL after successful deployment: `https://jayasuriyanrp.github.io/pocket-tools/`.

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

Files are processed on-device. No upload endpoints, analytics, accounts, or API keys. GitHub Pages serves the app and inference engines. Coding-style fonts use your device's available monospace fonts; no font service is contacted. Hugging Face serves model downloads and receives request metadata, never your image or achievements. Image output can be larger than the original, especially PNG, and the UI reports this honestly. JPEG replaces transparency with white. PDF compression is not included: reliable visual recompression requires a different pipeline. Encrypted PDFs are unsupported; merging/extraction does not preserve digital signatures.

Video and audio processing downloads approximately 32 MB on first use. The engine is self-hosted, single-threaded, and does not require cross-origin isolation headers unavailable on GitHub Pages. Input is capped at 200 MB; actual memory and codec limitations depend on the browser. Use a desktop browser and keep the tab open. Compression is not guaranteed to reduce already optimized videos.

Trim start/end times are in seconds and must be within the input duration. Trimming re-encodes rather than doing keyframe-only stream copies. PDF rotation is clockwise and adds to existing page rotation; page removal cannot leave an empty PDF. Cropping uses original-image percentages. Duplicate-line removal preserves whitespace and keeps the first occurrence. QR generation never navigates to or fetches the encoded URL. GZIP requires the browser's `CompressionStream` API. Archive inputs are limited to 200 MB total.

Background removal is optimized for people and portraits. It uses a pinned [ORMBG ONNX model](https://huggingface.co/onnx-community/ormbg-ONNX) (Apache-2.0), [Transformers.js](https://github.com/huggingface/transformers.js) (Apache-2.0), and [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT). The model is approximately 44 MB; the inference runtime downloads separately. Browser caching avoids repeated model downloads when available. Images are limited to 20 MB and 4096 pixels per side. Inference runs in a cancellable, single-threaded worker without cross-origin isolation. Model predictions can miss fine hair, translucent objects, or busy backgrounds; no perfect-result guarantee is made.

## Interactive editors

Open **Open interactive editor** inside an image tool (except AI background removal) or any PDF tool. The simple processing controls remain available; switching modes or replacing files discards unexported editor changes. Editor sessions stay in memory, not planner storage or JSON backups.

- **Images:** live preview, drag-to-crop with accessible percentage fields, proportional resizing, quarter-turn rotation, brightness/contrast/saturation, text/watermarks, freehand drawing, highlights, and drawn signatures. Undo/redo retains the last 30 edits. Select the output format and quality above the editor. Export each edited image before switching files; batch processing remains available in simple mode. Interactive inputs are limited to 20 MB each, 32 megapixels, and 8192 pixels per side; outputs have the same pixel limits.
- **PDFs:** locally rendered page thumbnails, drag-to-reorder or earlier/later buttons, selection, deletion, rotation, text, highlights, drawings, and drawn signatures. Checked pages are exported in the displayed order; the Split PDF tool creates one file per checked page. Rotate before annotating a page; clear its annotations before further rotation. Undo/redo restores page operations and annotations. Interactive inputs are limited to 50 MB total and 100 pages.

PDF previews use self-hosted [PDF.js](https://mozilla.github.io/pdf.js/) (Apache-2.0); exports use the existing pdf-lib library. There are no document uploads. Annotations become native PDF page content, without rasterizing the original pages or using transparent image masks. PDF text uses Helvetica and supports Western Latin characters; unsupported characters produce an explicit export error. Image text still uses the browser's sans-serif font. Existing PDF text/images cannot be rewritten in this free editor. It is **not secure redaction**, drawn signatures are **not digital signatures**, and page operations do not preserve digital signatures or all document-level features such as bookmarks/forms.

## My Day

Open **My Day** from the sidebar or visit `https://jayasuriyanrp.github.io/pocket-tools/#my-day`. Each calendar date has its own tasks with priorities, completion progress, top goal, notes, mood, and original motivational quote.

Edits save automatically to this browser's local storage on this device. Reopening the page in the same browser and profile restores your data. There is no account, upload, or cloud sync. Private browsing, clearing site data, or changing browser/profile can remove or hide your planner. Export JSON backups regularly.

**Export all data** creates one complete JSON backup: all daily tasks, goals, notes, moods, achievements, favorites, theme, and interface font. Import validates the format and asks for confirmation before replacing everything. Invalid imports leave current data unchanged. Complete backups support up to 25 MB; the planner and achievement datasets each support 10 MB. Each day supports up to 200 tasks, a 400-character goal, and 10,000-character notes.

Existing separate browser datasets are loaded into shared app state automatically. The first edit saves the unified dataset; old storage keys are left untouched for recovery. Older individual JSON backups can still be imported, replacing only their dataset while preserving everything else. Storage failures keep changes in memory with an explicit warning; export a complete backup before leaving or refreshing.

If another tab changes or clears planner storage, editing pauses without discarding this view. Export it if needed, then reload to use the latest saved data.

## Themes and achievements

Light and dark themes cover the toolkit, planner, achievements, tool dialogs, and editor controls using the semantic color tokens in `src/tokens.css`. Documents and image pixels keep their original colors; dark mode never inverts exported content. Components consume CSS variables, so both palettes can be maintained in one place. The theme starts from your system preference and saves your selection locally. Open **Font** in the header to choose light/dark/device theme and code/monospace, system sans-serif, or classic serif fonts. Device theme follows changes while the page is open. Fonts use local system stacks with no downloads; the font selection is included in complete backups. Older backups without a font preference use the original coding font.

Log achievements directly inside **My Day** for its selected date. **Achievements** provides the yearly overview and AI reflection. Both views share the same data and complete backup. Each achievement supports a 200-character title, 60-character category, and 1,000-character notes; up to 2,000 entries are supported.

The year-end review runs **SmolLM2-360M-Instruct** in a cancellable browser worker on your CPU. The pinned [Apache-2.0 model](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct) downloads approximately 388 MB of quantized weights plus inference assets on first use. Allow several minutes and use a desktop browser. Browser caches can be evicted. Achievements and task data never go to an AI service.

The AI draft uses up to 12 chronological achievement examples and exact My Day task counts for the selected year, including recoverable in-memory changes. It can hallucinate or produce an incomplete reflection: verify it against the source facts. The downloadable year-end Markdown report includes all recorded achievements, task totals, and the clearly labeled AI draft; it is a report, not a replacement for the complete JSON backup. Reports remain available in memory until refreshed or the personal data/year changes; download ones you want to keep.

## Development

Requires Node.js 24 and npm.

```sh
npm ci
npm run icons
npm run dev
npm test
npm run typecheck
npm run lint
npm run format
npm run format:check
npm run check
npm run build
npm run preview
```

Build/dev scripts generate the original pocket-and-terminal brand icon and copy the installed FFmpeg and ONNX runtime assets into ignored public directories. `npm run icons` regenerates the SVG, PNG, ICO favicon, and Apple touch icon in `public/icons/`. The generator in `scripts/generate-icons.mjs` uses the light palette's accent/on-accent tokens from `src/tokens.css`, keeping the blue brand consistent across themes without duplicating palette values. Runtime libraries are bundled locally; PDF, video, and AI engines load only when needed. FFmpeg includes GPL components such as libx264; review the upstream [FFmpeg.wasm licensing](https://github.com/ffmpegwasm/ffmpeg.wasm#license) before redistribution.

ESLint checks TypeScript and React hooks; Prettier formats source and configuration files. Production builds enforce linting and formatting, so the existing Pages workflow enforces these checks too.

### Source structure

- `src/components/`: focused tool-dialog/catalog controls, daily task/details components, achievement forms/lists, and the cancellable year review.
- `src/types/`: independent tool, processing, and personal-data interfaces.
- `src/app-data.ts` and `src/app-data-context.tsx`: versioned validation, non-destructive migration, one shared saved dataset, and explicit storage errors.
- `src/backup-controls.tsx`: reusable complete export/import with confirmation and legacy-backup support.
- `src/tokens.css`: semantic light/dark design tokens; component styles use variables rather than their own color palettes.

## GitHub Pages

Push to `main` in `JayasuriyanRP/pocket-tools`, then select **Settings → Pages → Source → GitHub Actions**. The included workflow tests, builds, and deploys the site. It uses a unique artifact name for each run attempt and checks artifact availability up to 15 times at two-second intervals, with a one-minute step timeout. Relative asset URLs support a project subpath.

Expected URL after successful deployment: `https://jayasuriyanrp.github.io/pocket-tools/`.

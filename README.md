# Pocket Tools

An original, privacy-first React + TypeScript/TSX toolkit for GitHub Pages. Inspired by the idea of a browser utility directory, not a copy of any existing site's content or design.

## Tools

- One **Image Editor** for compression, resizing, JPG/PNG/WebP conversion, cropping, rotation/flips, photo filters/adjustments, editable overlays, and AI background removal; batch conversion/compression and ZIP downloads remain available.
- One **PDF Editor** for merge, extraction, splitting, page rotation/removal/reordering, editable annotations, existing form filling, and images to PDF.
- **Video Editor:** self-hosted OpenReel with a full-screen multi-track timeline, cuts, effects, text, local project storage and native exports.
- Video compression, MP4 (H.264/AAC) and WebM (VP8/Opus) conversion, and audio extraction using single-threaded FFmpeg WebAssembly.
- **Audio Studio:** self-hosted waveform/multitrack editing, recording, noise restoration, effects, mixing, mastering, and multi-format exports.
- **QR Code Editor:** live preview, URL/text/Wi-Fi/email/phone presets, dot/corner styles, gradients, size, quiet zone, error correction, optional center logo, and PNG/SVG/JPEG/WebP downloads.
- Word counts, JSON formatting, Unicode Base64, URL encoding/decoding, Unicode-aware case conversion, and duplicate-line removal.
- ZIP archives (DEFLATE) and individual GZIP compression.
- Search, category filters, and locally saved favorites.

Files are processed on-device. No upload endpoints, analytics, accounts, or API keys. GitHub Pages serves the app and inference engines. Interface fonts use your device's available fonts; the image editor's optional custom web fonts can contact its font service. Hugging Face serves model downloads and receives request metadata, never your image or achievements. Image output can be larger than the original, especially PNG, and the UI reports this honestly. JPEG replaces transparency with white. PDF compression is not included: reliable visual recompression requires a different pipeline. Encrypted PDFs are unsupported; merging/extraction does not preserve digital signatures.

Video processing downloads approximately 32 MB on first use. The engine is self-hosted, single-threaded, and does not require cross-origin isolation headers unavailable on GitHub Pages. Input is capped at 200 MB; actual memory and codec limitations depend on the browser. Use a desktop browser and keep the tab open. Compression is not guaranteed to reduce already optimized videos.

Audio edits and exports use Audio Studio's native waveform/session tools. PDF rotation is clockwise and adds to existing page rotation; page removal cannot leave an empty PDF. Interactive cropping uses the native editor's crop frame. Duplicate-line removal preserves whitespace and keeps the first occurrence. QR generation never navigates to or fetches the encoded URL. GZIP requires the browser's `CompressionStream` API. Archive inputs are limited to 200 MB total.

Background removal is optimized for people and portraits. It uses a pinned [ORMBG ONNX model](https://huggingface.co/onnx-community/ormbg-ONNX) (Apache-2.0), [Transformers.js](https://github.com/huggingface/transformers.js) (Apache-2.0), and [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT). The model is approximately 44 MB; the inference runtime downloads separately. Browser caching avoids repeated model downloads when available. Images are limited to 20 MB and 4096 pixels per side. Inference runs in a cancellable, single-threaded worker without cross-origin isolation. Model predictions can miss fine hair, translucent objects, or busy backgrounds; no perfect-result guarantee is made.

## Interactive editors

Open any editor directly from the catalog. Image, PDF, QR, video, and audio workspaces fill the browser viewport in the current tab on desktop and mobile; the compact header and close button stay outside the scrolling content. Image and PDF editors open immediately without a separate upload panel. Use the image editor's native **Image** menu or the PDF toolbar's folder button to import or replace sources. PDF import, merge/split and export controls share its toolbar (along the bottom on narrow screens), with export disabled until a document is ready. The image header's **Batch mode** retains conversion/compression of originals. Editing tips are collapsible. Switching modes or replacing files discards unexported editor changes. Editor sessions stay in memory, not planner storage or JSON backups. Prepared image/PDF/QR exports appear under **Downloads** in the header, without shrinking the workspace or duplicating previews. Tool cards show two-line descriptions; hover reveals the full description.

Video and audio start immediately inside a same-origin frame in Pocket Tools, retaining their native menus, local storage, workers, and downloads. The header provides collapsible **Help** and an optional separate-tab link; closing a loaded studio asks for confirmation because unexported work may be lost. Audio recording uses the browser's microphone permission. Studio applications remain separately built programs, not imports into the React bundle. A missing or failed studio build shows an explicit error and Retry instead of recursively displaying the catalog.

QR editing has an always-visible live canvas and contextual **Content**, **Design**, and **Export settings** panels. The settings sit beside the preview on desktop and beneath it on narrow screens, scrolling independently. Content/style changes update the SVG preview automatically; while a new preview is generated, the previous one remains dimmed and export is disabled. Raster downloads are prepared only on export, not on every keystroke. Exported files use the current valid preview, and the live canvas replaces duplicate result previews.

The hand-built image/PDF toolbars and annotation surfaces have been replaced with the requested open-source editors. Each uses its own native tools, contextual options, history, and export controls rather than duplicate application menus. Light/dark appearance follows the app's design tokens.

Ascentspark is pinned to 1.3.0 with a recorded [image integration patch](patches/@ascentsparksoftware+react-image-editor+1.3.0.patch). Resizing fits the view to the existing crop instead of moving the image away from its crop; scene edits and history keep their coordinates, and aspect changes respect the current camera. The ESM integration also starts with an empty workspace, enforces the existing image size/type limits on native imports, and forwards the loaded source through `onImageLoaded` (with matching types) so native imports retain the source filename and original-size frame. `npm ci` reapplies this patch through `patch-package`. Verify equivalent upstream behavior before removing the patch or upgrading the SDK.

- **Images:** [Ascentspark React Image Editor](https://github.com/ascentspark/react-image-editor) (MIT), in full workspace mode, built on Fabric.js. Includes crop, rotate, flip, pan/zoom, filters, drawing, text, shapes, redaction, layers and undo/redo. Its Export menu chooses PNG/JPEG/WebP and quality; **Prepare download** adds the result to the header's Downloads menu without an automatic download. The initial **Original size** crop/export frame preserves the source dimensions. Image SVG export is not exposed because the current SDK exports the whole workspace rather than the crop frame. Choose **Free** before changing the canvas dimensions. Export before switching sources. Initial images are limited to 20 MB, 32 megapixels and 8192 pixels per side. System text fonts are supplied; explicitly choosing a custom web font in the library can request its font service.
- **AI background:** the image editor's native AI tools use an adapter to the existing local ORMBG worker, not an image-upload service or the optional IMG.LY package. Current composited pixels are processed. The original source remains unchanged. Cancellation stops the worker; closing the tool cancels pending inference. A solid background can be added with the editor's background tool.
- **PDFs:** [EmbedPDF React Viewer](https://github.com/embedpdf/embed-pdf-viewer) (Apache-2.0) opens immediately into an empty editor with native annotations, forms, visual signatures, applied redaction, page management, search, thumbnails, history and download. Its PDFium WASM and workers are served by this site. The toolbar's folder button opens mixed PDF/image sources in separate tabs, limited to 50 MB/100 pages total. Existing form fields are preserved when opening PDFs. **Prepare PDF download** exports the active document with its edits. **Merge all opened PDFs** and **Split active PDF** are toolbar buttons using pdf-lib on current edited bytes, flattening form fields in those results. They do not operate on stale originals.
- **QR:** [qr-code-styling](https://github.com/kozakdenys/qr-code-styling) (MIT) supplies dot/corner shapes, linear/radial gradients and embedded logos, with PNG/SVG/JPEG/WebP exports matching the preview. Content presets, design and logos share 30-change undo/redo. The File/Edit/View/Tools menu provides export, history, preview zoom and content presets; text inputs retain native undo. Output is 128-2048 pixels, with at least three pixels per module and 4-16 modules of quiet zone. Both gradient stops require 4.5:1 contrast on the light background. Rounded corner eyes can reduce scanner compatibility; use square corners for widest support. Logos require high correction and can reduce scan reliability: test downloaded codes before sharing. Wi-Fi passwords are readable by scanners. QR settings and credentials stay in memory.
- **Video:** [OpenReel](https://github.com/Augani/openreel-video) (MIT), pinned to release 2.0.1 (`d6bbac4ff99ed810877aaaea314d58042a3733c8`), starts inside Pocket Tools using the self-hosted `openreel/` application, not an external hosted service. It provides its own timeline, preview, cut/split, effects, text, undo/redo and export controls. Projects use OpenReel's local IndexedDB storage and project exports; they are **not included in planner backups**. Keep separate OpenReel project backups before clearing site data. Its native UI has its own theme. Desktop Chrome/Edge with WebCodecs are recommended; codec availability and performance depend on the device. The offline build uses local fonts and omits the threaded FFmpeg fallback. No cross-origin isolation headers are required. External connections are blocked by its content security policy; online AI and cloud collaboration are not included.
- **Audio Studio:** [HeyPuter Audio Studio](https://github.com/HeyPuter/everything/tree/43369a73bcbddb8baad7ca29d68956a9280e1e7b/src/audio-studio), version 2.0.0, pinned to `43369a73bcbddb8baad7ca29d68956a9280e1e7b`, starts inside Pocket Tools using the separately built `audio-studio/` application. The app is **AGPL-3.0-only**, not the enclosing repository's MIT license. Its license and matching modified source archive are linked both in the header's Help and inside the app. Waveform/spectral editing, recording, restoration, multitrack mixing, effects, mastering, undo/redo, and WAV/AIFF/FLAC/MP3/Opus/AAC export use the native workstation. Browser codec availability varies; microphone use requires permission. Local recovery/session storage is **not included in planner backups**. Keep separate audio/session exports before clearing site data. Audio Studio has its own appearance preferences. The local build removes Puter.js and analytics, avoids origin-wide service-worker removal, and blocks external connections via CSP; cloud storage/sign-in and online speech generation are unavailable. No backend or cross-origin isolation is required.

Favorites for the old individual image/PDF tools automatically map to the unified editors, including imported backups, without rewriting legacy storage. Old audio-trim/audio-convert favorites merge into Audio Studio. The former video-trim catalog ID is retained so its favorite now opens OpenReel.

There are no document uploads. Adding PDF annotations does not rewrite original text/images. Apply redactions with EmbedPDF's redaction tool and export the resulting document; merely drawing a rectangle is not redaction. Drawn signatures are visual marks, not proof of identity. Merge/split can invalidate digital signatures and discard document-level features. Third-party license notices are served under `licenses/`.

## My Day

Open **My Day** from the sidebar or visit `https://jayasuriyanrp.github.io/pocket-tools/#my-day`. Each calendar date has its own tasks with priorities, completion progress, top goal, notes, mood, and original motivational quote.

Edits save automatically to this browser's local storage on this device. Reopening the page in the same browser and profile restores your data. There is no account, upload, or cloud sync. Private browsing, clearing site data, or changing browser/profile can remove or hide your planner. Export JSON backups regularly.

**Export all data** creates one complete JSON backup: all daily tasks, goals, notes, moods, achievements, favorites, theme, and interface font. Import validates the format and asks for confirmation before replacing everything. Invalid imports leave current data unchanged. Complete backups support up to 25 MB; the planner and achievement datasets each support 10 MB. Each day supports up to 200 tasks, a 400-character goal, and 10,000-character notes.

Existing separate browser datasets are loaded into shared app state automatically. The first edit saves the unified dataset; old storage keys are left untouched for recovery. Older individual JSON backups can still be imported, replacing only their dataset while preserving everything else. Storage failures keep changes in memory with an explicit warning; export a complete backup before leaving or refreshing.

If another tab changes or clears planner storage, editing pauses without discarding this view. Export it if needed, then reload to use the latest saved data.

## Themes and achievements

Light and dark themes cover the toolkit, planner, achievements, tool dialogs, and editor controls using the semantic color tokens in `src/tokens.css`. Documents and image pixels keep their original colors; dark mode never inverts exported content. Components consume CSS variables, so both palettes can be maintained in one place. Tool cards have distinct per-category surface, border and ink tokens in both themes. The promotional hero appears only on the main, unfiltered tools view, not category, favorites, planner, achievement or settings pages. The theme starts from your system preference and saves your selection locally. Open **Settings** in the sidebar or the header shortcut, or visit `#settings`, to choose light/dark/device theme and code/monospace, system sans-serif, or classic serif fonts. Device theme follows changes on every page, even with Settings closed. Fonts use local system stacks with no downloads; the font selection is included in complete backups. Older backups without a font preference use the original coding font.

Log achievements directly inside **My Day** for its selected date. **Achievements** provides the yearly overview and AI reflection. Both views share the same data and complete backup. Each achievement supports a 200-character title, 60-character category, and 1,000-character notes; up to 2,000 entries are supported.

The year-end review runs **SmolLM2-360M-Instruct** in a cancellable browser worker on your CPU. The pinned [Apache-2.0 model](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct) downloads approximately 388 MB of quantized weights plus inference assets on first use. Allow several minutes and use a desktop browser. Browser caches can be evicted. Achievements and task data never go to an AI service.

The AI draft uses up to 12 chronological achievement examples and exact My Day task counts for the selected year, including recoverable in-memory changes. It can hallucinate or produce an incomplete reflection: verify it against the source facts. The downloadable year-end Markdown report includes all recorded achievements, task totals, and the clearly labeled AI draft; it is a report, not a replacement for the complete JSON backup. Reports remain available in memory until refreshed or the personal data/year changes; download ones you want to keep.

## Development

Requires Node.js 24 and npm.

```sh
npm ci
npm run icons
npm run build:video
npm run build:audio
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

`npm run build:video` clones the pinned OpenReel source into ignored `.cache/openreel/`, installs its frozen workspace dependencies with the patched pinned pnpm and install scripts disabled, type-checks it, builds its audio WASM and offline web bundle, and copies the result and MIT notice into ignored `public/openreel/`. Run it once before development; production builds run it automatically. The initial build needs network access and adds time to the Pages build. Matching built assets are reused locally and cached by GitHub Actions; changing the integration script or patches invalidates that cache. Recorded integration patches remove two obsolete upstream TypeScript suppression comments, pin its package manager to the patched version (preventing an automatic downgrade), and disable desktop-only experimental chunk merging for the browser build; upstream type checking remains enabled. External AI/collaboration connections are blocked in the generated entry page. The app's tests explicitly target `test/`, excluding the downloaded upstream source.

`npm run build:audio` clones only the pinned Audio Studio subtree into ignored `.cache/audio-studio/`, applies [the recorded local-only patch](scripts/audio-studio.patch), installs its frozen dependencies from the public npm registry with scripts disabled, checks upstream dependency licenses, and builds the static app into ignored `public/audio-studio/`. Committed WASM binaries avoid a Rust toolchain requirement. The patch updates vulnerable undici/ws test dependencies within their existing ranges. Matching builds are reused locally. Production builds run this automatically. The generated `source.zip` contains the matching modified application, Rust/WASM sources, license, lockfile, patch, and build instructions. The AGPL application remains a separate program displayed in a same-origin frame; its code is not imported into the React bundle.

### Source structure

- `src/components/`: focused tool-dialog/catalog controls, daily task/details components, achievement forms/lists, and the cancellable year review.
- `src/types/`: independent tool, processing, and personal-data interfaces.
- `src/app-data.ts` and `src/app-data-context.tsx`: versioned validation, non-destructive migration, one shared saved dataset, and explicit storage errors.
- `src/backup-controls.tsx`: reusable complete export/import with confirmation and legacy-backup support.
- `src/tokens.css`: semantic light/dark design tokens; component styles use variables rather than their own color palettes.

## GitHub Pages

Push to `main` in `JayasuriyanRP/pocket-tools`, then select **Settings → Pages → Source → GitHub Actions**. The included workflow tests, builds, and deploys the site. It uses a unique artifact name for each run attempt and checks artifact availability up to 15 times at two-second intervals, with a one-minute step timeout. Relative asset URLs support a project subpath.

Expected URL after successful deployment: `https://jayasuriyanrp.github.io/pocket-tools/`.

## Sync between devices (optional)

Settings → Sync lets you keep data in step across devices through your own Firebase project. Data is encrypted in the browser with a passphrase (PBKDF2 + AES-GCM) before upload; Firestore only holds an encrypted blob at `pocketTools/{uid}`.

1. In the Firebase console, add a Web app and copy its config.
2. Enable Authentication → Google, and add your site domain (for example `jayasuriyanrp.github.io`) to the authorized domains.
3. Create a Firestore database with these rules:

   ```
   match /pocketTools/{uid} {
     allow read, write: if request.auth != null && request.auth.uid == uid;
   }
   ```

4. If your database ID is not `(default)` (the console URL shows `/databases/-default-/` for the default one), add `databaseId: "your-id"` to the config. The app also detects a database named `default` automatically.
5. Paste the config into Settings → Sync on each device (or set `VITE_FIREBASE_CONFIG` at build time), sign in with Google and enter the same passphrase.

# Pocket Tools

An original, privacy-first React + TypeScript/TSX toolkit for GitHub Pages. Inspired by the idea of a browser utility directory, not a copy of any existing site's content or design.

## Tools

- Batch image compression, resizing (aspect ratio preserved), and JPG/PNG/WebP conversion; ZIP downloads.
- PDF merge, page extraction, and images to PDF.
- Video compression to MP4 and audio extraction to MP3 using single-threaded FFmpeg WebAssembly.
- Word counts, JSON formatting, Unicode Base64, and URL encoding/decoding.
- Search, category filters, and locally saved favorites.

Files are processed on-device. No upload endpoints, analytics, accounts, or API keys. GitHub Pages serves the app and video engine; Google Fonts serves fonts and receives standard network request metadata. Image output can be larger than the original, especially PNG, and the UI reports this honestly. JPEG replaces transparency with white. PDF compression is not included: reliable visual recompression requires a different pipeline. Encrypted PDFs are unsupported; merging/extraction does not preserve digital signatures.

Video processing downloads approximately 32 MB on first use. The engine is self-hosted, single-threaded, and does not require cross-origin isolation headers unavailable on GitHub Pages. Input is capped at 200 MB; actual memory and codec limitations depend on the browser. Use a desktop browser and keep the tab open. Compression is not guaranteed to reduce already optimized videos.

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

Build/dev scripts copy the installed FFmpeg core into the ignored public directory. Runtime libraries are bundled locally; PDF and video engines load only when needed. FFmpeg includes GPL components such as libx264; review the upstream [FFmpeg.wasm licensing](https://github.com/ffmpegwasm/ffmpeg.wasm#license) before redistribution.

## GitHub Pages

Push to `main` in `JayasuriyanRP/pocket-tools`, then select **Settings → Pages → Source → GitHub Actions**. The included workflow tests, builds, and deploys the site. Relative asset URLs support a project subpath.

Expected URL after successful deployment: `https://jayasuriyanrp.github.io/pocket-tools/`.

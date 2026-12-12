import { cropRectangle, parsePages, validateTrim } from "./utils.ts";
import type { Tool } from "./catalog.ts";
import { mediaCommand } from "./media.ts";
import type { MediaOptions } from "./media.ts";

export interface Options extends MediaOptions {
  format: string;
  quality: number;
  width: number | string;
  pages: string;
  videoWidth: number;
  crf: number;
  cropX: number | string;
  cropY: number | string;
  cropWidth: number | string;
  cropHeight: number | string;
  rotation: number;
  watermark: string;
  watermarkSize: number;
  watermarkOpacity: number;
  watermarkPosition: "center" | "bottom-right";
  archiveFormat: "zip" | "gzip";
  qrSize: number;
  qrCorrection: "L" | "M" | "Q" | "H";
  background: "transparent" | "color";
  backgroundColor: string;
}

export const defaultOptions: Options = {
  format: "image/webp",
  quality: 0.8,
  width: 1200,
  pages: "1",
  videoWidth: 1280,
  crf: 28,
  cropX: 0,
  cropY: 0,
  cropWidth: 100,
  cropHeight: 100,
  rotation: 90,
  watermark: "",
  watermarkSize: 5,
  watermarkOpacity: 0.7,
  watermarkPosition: "bottom-right",
  start: "0",
  end: "10",
  videoFormat: "mp4",
  audioFormat: "mp3",
  archiveFormat: "zip",
  qrSize: 512,
  qrCorrection: "M",
  background: "transparent",
  backgroundColor: "#ffffff",
};

export interface OutputFile {
  name: string;
  blob: Blob;
  originalSize?: number;
}

async function canvasBlob(
  canvas: HTMLCanvasElement,
  format: string,
  quality = 0.8,
) {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, format, quality),
  );
  if (!blob || blob.type !== format)
    throw new Error("Your browser cannot export the selected image format.");
  return blob;
}

async function imageBlob(
  file: File,
  {
    format = "image/webp",
    quality = 0.8,
    width = 0,
  }: { format?: string; quality?: number; width?: number } = {},
  id = "",
  edits = defaultOptions,
) {
  const image = await createImageBitmap(file);
  try {
    const crop =
      id === "image-crop"
        ? cropRectangle(image.width, image.height, [
            edits.cropX,
            edits.cropY,
            edits.cropWidth,
            edits.cropHeight,
          ])
        : { x: 0, y: 0, width: image.width, height: image.height };
    const rotation = id === "image-rotate" ? edits.rotation : 0;
    if (![0, 90, 180, 270].includes(rotation))
      throw new Error("Choose a rotation of 90, 180, or 270 degrees.");
    const drawWidth = width || crop.width;
    const drawHeight = Math.max(
      1,
      Math.round((crop.height * drawWidth) / crop.width),
    );
    const canvas = document.createElement("canvas");
    canvas.width = rotation % 180 ? drawHeight : drawWidth;
    canvas.height = rotation % 180 ? drawWidth : drawHeight;
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error("Your browser does not support image processing.");
    if (format === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.save();
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate((rotation * Math.PI) / 180);
    context.drawImage(
      image,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      -drawWidth / 2,
      -drawHeight / 2,
      drawWidth,
      drawHeight,
    );
    context.restore();
    if (id === "image-watermark") {
      if (!edits.watermark.trim() || edits.watermark.length > 100)
        throw new Error("Enter a watermark between 1 and 100 characters.");
      const margin = Math.max(2, Math.round(canvas.width * 0.025));
      let fontSize = Math.max(
        1,
        Math.round((canvas.width * edits.watermarkSize) / 100),
      );
      context.font = `600 ${fontSize}px sans-serif`;
      while (
        context.measureText(edits.watermark).width >
          Math.max(1, canvas.width - 2 * margin) &&
        fontSize > 1
      ) {
        context.font = `600 ${--fontSize}px sans-serif`;
      }
      context.globalAlpha = edits.watermarkOpacity;
      context.fillStyle = "#ffffff";
      context.strokeStyle = "#000000";
      context.lineWidth = Math.max(1, fontSize / 15);
      context.textAlign =
        edits.watermarkPosition === "center" ? "center" : "right";
      context.textBaseline =
        edits.watermarkPosition === "center" ? "middle" : "bottom";
      const x =
        edits.watermarkPosition === "center"
          ? canvas.width / 2
          : canvas.width - margin;
      const y =
        edits.watermarkPosition === "center"
          ? canvas.height / 2
          : canvas.height - margin;
      context.strokeText(edits.watermark, x, y);
      context.fillText(edits.watermark, x, y);
    }
    return canvasBlob(canvas, format, quality);
  } finally {
    image.close();
  }
}

export async function generateQRCode(
  text: string,
  options: Options,
): Promise<OutputFile[]> {
  if (!text.trim()) throw new Error("Enter text or a URL for your QR code.");
  const { default: QRCode } = await import("qrcode");
  const canvas = document.createElement("canvas");
  await QRCode.toCanvas(canvas, text, {
    width: options.qrSize,
    margin: 4,
    errorCorrectionLevel: options.qrCorrection,
  });
  return [{ name: "qr-code.png", blob: await canvasBlob(canvas, "image/png") }];
}

export async function processFiles(
  tool: Tool,
  files: File[],
  options: Options,
  report: (status: string) => void,
  registerCancel: (cancel: (() => void) | null) => void,
): Promise<OutputFile[]> {
  if (!files.length) throw new Error("Choose at least one file.");
  const id = tool.id;
  if (id === "image-background") {
    const { removeBackground } = await import("./background.ts");
    return removeBackground(files[0], options, report, registerCancel);
  }
  if (id.startsWith("image-")) {
    const output = [];
    for (const [index, file] of files.entries()) {
      report(`Processing image ${index + 1} of ${files.length}...`);
      const blob = await imageBlob(
        file,
        {
          ...options,
          width: id === "image-resizer" ? Number(options.width) : 0,
        },
        id,
        options,
      );
      const suffixes: Record<string, string> = {
          "image-resizer": "resized",
          "image-crop": "cropped",
          "image-rotate": "rotated",
          "image-watermark": "watermarked",
        };
      const suffix = suffixes[id] ?? "optimized";
      output.push({
        name: `${file.name.replace(/\.[^.]+$/, "")}-${suffix}.${options.format.split("/")[1].replace("jpeg", "jpg")}`,
        blob,
        originalSize: file.size,
      });
    }
    return output;
  }
  if (id.startsWith("pdf-") || id === "images-pdf") {
    const { PDFDocument, degrees } = await import("pdf-lib");
    const document = await PDFDocument.create();
    for (const [index, file] of files.entries()) {
      report(`Reading file ${index + 1} of ${files.length}...`);
      if (id === "images-pdf") {
        const blob = await imageBlob(file, { format: "image/png" });
        const image = await document.embedPng(await blob.arrayBuffer());
        const page = document.addPage([image.width, image.height]);
        page.drawImage(image, {
          x: 0,
          y: 0,
          width: image.width,
          height: image.height,
        });
      } else {
        const source = await PDFDocument.load(await file.arrayBuffer());
        if (id === "pdf-split") {
          const output: OutputFile[] = [];
          for (const index of source.getPageIndices()) {
            report(
              `Splitting page ${index + 1} of ${source.getPageCount()}...`,
            );
            const part = await PDFDocument.create();
            const [page] = await part.copyPages(source, [index]);
            part.addPage(page);
            output.push({
              name: `page-${index + 1}.pdf`,
              blob: new Blob([new Uint8Array(await part.save())], {
                type: "application/pdf",
              }),
            });
          }
          return output;
        }
        if (id === "pdf-rotate") {
          const indices = parsePages(options.pages, source.getPageCount());
          if (![90, 180, 270].includes(options.rotation))
            throw new Error("Choose a rotation of 90, 180, or 270 degrees.");
          for (const index of indices) {
            const page = source.getPage(index);
            page.setRotation(
              degrees((page.getRotation().angle + options.rotation) % 360),
            );
          }
          return [
            {
              name: "rotated-pages.pdf",
              blob: new Blob([new Uint8Array(await source.save())], {
                type: "application/pdf",
              }),
            },
          ];
        }
        const removed =
          id === "pdf-remove"
            ? new Set(parsePages(options.pages, source.getPageCount()))
            : new Set<number>();
        const indices =
          id === "pdf-extract"
            ? parsePages(options.pages, source.getPageCount())
            : source.getPageIndices().filter((index) => !removed.has(index));
        if (!indices.length)
          throw new Error("Keep at least one page in the PDF.");
        for (const page of await document.copyPages(source, indices))
          document.addPage(page);
      }
    }
    return [
      {
        name:
          id === "pdf-extract"
            ? "extracted-pages.pdf"
            : id === "pdf-remove"
              ? "remaining-pages.pdf"
              : id === "images-pdf"
                ? "images.pdf"
                : "merged.pdf",
        blob: new Blob([new Uint8Array(await document.save())], {
          type: "application/pdf",
        }),
      },
    ];
  }
  if (id === "file-compress") {
    if (files.reduce((size, file) => size + file.size, 0) > 200 * 1024 ** 2)
      throw new Error(
        "Archive input is limited to 200 MB total to protect browser memory.",
      );
    if (options.archiveFormat === "gzip") {
      if (typeof CompressionStream === "undefined")
        throw new Error(
          "Your browser does not support GZIP compression. Choose ZIP or use a newer browser.",
        );
      const output: OutputFile[] = [];
      for (const file of files) {
        report(`Compressing ${file.name}...`);
        const compressed = await new Response(
          file.stream().pipeThrough(new CompressionStream("gzip")),
        ).arrayBuffer();
        output.push({
          name: `${file.name}.gz`,
          blob: new Blob([compressed], { type: "application/gzip" }),
          originalSize: file.size,
        });
      }
      return output;
    }
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    for (const [index, file] of files.entries())
      zip.file(`${index + 1}-${file.name}`, await file.arrayBuffer());
    report("Creating ZIP archive...");
    return [
      {
        name: "archive.zip",
        blob: await zip.generateAsync({
          type: "blob",
          compression: "DEFLATE",
          compressionOptions: { level: 6 },
        }),
      },
    ];
  }
  if (id.startsWith("video-") || id.startsWith("audio-")) {
    if (files[0].size > 200 * 1024 ** 2)
      throw new Error(
        "Media files are limited to 200 MB to protect browser memory. Try a smaller file.",
      );
    if (id.endsWith("-trim")) validateTrim(options.start, options.end);
    const { FFmpeg } = await import("@ffmpeg/ffmpeg");
    const ffmpeg = new FFmpeg();
    registerCancel(() => ffmpeg.terminate());
    try {
      report("Loading video engine (~32 MB on first use)...");
      const logs: string[] = [];
      ffmpeg.on("log", ({ message }) => {
        logs.push(message);
        if (logs.length > 100) logs.shift();
      });
      ffmpeg.on("progress", ({ progress }) =>
        report(
          `Processing media... ${Math.min(99, Math.max(0, Math.round(progress * 100)))}%`,
        ),
      );
      await ffmpeg.load({
        coreURL: new URL("ffmpeg/ffmpeg-core.js", document.baseURI).href,
        wasmURL: new URL("ffmpeg/ffmpeg-core.wasm", document.baseURI).href,
      });
      const extension =
        files[0].name
          .split(".")
          .pop()
          ?.replace(/[^a-z0-9]/gi, "") || "mp4";
      const input = `input.${extension}`;
      await ffmpeg.writeFile(
        input,
        new Uint8Array(await files[0].arrayBuffer()),
      );
      let duration: number | undefined;
      if (id.endsWith("-trim")) {
        // FFmpeg prints input metadata even though this probe has no output target.
        await ffmpeg.exec(["-i", input]);
        const match = logs
          .join("\n")
          .match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
        if (!match)
          throw new Error(
            "Could not read the file duration. Choose a different file before trimming.",
          );
        duration =
          Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
      }
      const command = mediaCommand(id, input, options, duration);
      report("Processing media... This can take several minutes.");
      logs.length = 0;
      if ((await ffmpeg.exec(command.args)) !== 0)
        throw new Error(
          `Media processing failed. The codec may be unsupported or the file may have no audio track. ${logs.slice(-3).join(" ")}`,
        );
      const bytes = await ffmpeg.readFile(command.name);
      if (!(bytes instanceof Uint8Array))
        throw new Error("The video engine returned an invalid output.");
      return [
        {
          name: command.name,
          blob: new Blob([new Uint8Array(bytes)], { type: command.mime }),
          originalSize: files[0].size,
        },
      ];
    } finally {
      ffmpeg.terminate();
      registerCancel(null);
    }
  }
  throw new Error("Unknown file tool.");
}

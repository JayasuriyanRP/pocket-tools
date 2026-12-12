import type { MediaOptions } from '../media.ts';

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
  watermarkPosition: 'center' | 'bottom-right';
  archiveFormat: 'zip' | 'gzip';
  qrSize: number;
  qrCorrection: 'L' | 'M' | 'Q' | 'H';
  background: 'transparent' | 'color';
  backgroundColor: string;
}

export interface OutputFile {
  name: string;
  blob: Blob;
  originalSize?: number;
}

import type { Options } from 'qr-code-styling';
import type { QRContent, QRDesign } from './types/qr.ts';
import { validateQRDesign } from './qr.ts';

export const dotStyles = [
  'square',
  'dots',
  'rounded',
  'classy',
  'classy-rounded',
  'extra-rounded',
] as const;
export const cornerStyles = ['square', 'dot', 'extra-rounded'] as const;
export const eyeStyles = ['square', 'dot'] as const;
export const gradientStyles = ['none', 'linear', 'radial'] as const;

export async function styledQROptions(
  content: QRContent,
  design: QRDesign,
): Promise<Options> {
  if (
    (design.dots && !dotStyles.some((value) => value === design.dots)) ||
    (design.cornersSquare &&
      !cornerStyles.some((value) => value === design.cornersSquare)) ||
    (design.cornersDot &&
      !eyeStyles.some((value) => value === design.cornersDot)) ||
    (design.gradient &&
      !gradientStyles.some((value) => value === design.gradient))
  )
    throw new Error('Choose supported QR dot, corner and gradient styles.');
  const { payload, modules } = await validateQRDesign(content, design);
  return {
    type: 'svg',
    // The bundled styling encoder takes binary strings, not UTF-8 text.
    data: Array.from(new TextEncoder().encode(payload), (byte) =>
      String.fromCharCode(byte),
    ).join(''),
    width: design.size,
    height: design.size,
    margin: Math.ceil(
      (design.margin * design.size) / (modules + 2 * design.margin),
    ),
    image: design.logo || undefined,
    qrOptions: { mode: 'Byte', errorCorrectionLevel: design.correction },
    dotsOptions: {
      type: design.dots ?? 'square',
      color: design.foreground,
      roundSize: false,
      gradient:
        design.gradient && design.gradient !== 'none'
          ? {
              type: design.gradient,
              rotation: 0,
              colorStops: [
                { offset: 0, color: design.foreground },
                { offset: 1, color: design.gradientColor! },
              ],
            }
          : undefined,
    },
    cornersSquareOptions: {
      type: design.cornersSquare ?? 'square',
      color: design.foreground,
    },
    cornersDotOptions: {
      type: design.cornersDot ?? 'square',
      color: design.foreground,
    },
    backgroundOptions: { color: design.background },
    imageOptions: {
      imageSize: 0.07,
      margin: 2,
      saveAsBlob: true,
      hideBackgroundDots: true,
    },
  };
}

export async function createStyledQR(content: QRContent, design: QRDesign) {
  const options = await styledQROptions(content, design);
  const { default: QRCodeStyling } = await import('qr-code-styling');
  return new QRCodeStyling(options);
}

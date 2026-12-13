import type { QRContent, QRDesign } from './types/qr.ts';

function escapeWiFi(value: string) {
  return value.replace(/[\\;:,"]/g, '\\$&');
}

export function qrPayload(content: QRContent) {
  let payload: string;
  switch (content.preset) {
    case 'wifi':
      if (
        !content.ssid.trim() ||
        content.ssid.length > 128 ||
        content.password.length > 256
      )
        throw new Error(
          'Enter a Wi-Fi network name (up to 128 characters) and a password up to 256 characters.',
        );
      if (content.security !== 'nopass' && !content.password)
        throw new Error('Enter the Wi-Fi password or choose an open network.');
      payload = `WIFI:T:${content.security};S:${escapeWiFi(content.ssid)};P:${content.security === 'nopass' ? '' : escapeWiFi(content.password)};H:${content.hidden};;`;
      break;
    case 'email': {
      if (
        !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(content.email) ||
        content.email.length > 254
      )
        throw new Error('Enter a valid email address.');
      const query = [
        content.subject && `subject=${encodeURIComponent(content.subject)}`,
        content.body && `body=${encodeURIComponent(content.body)}`,
      ]
        .filter(Boolean)
        .join('&');
      payload = `mailto:${encodeURIComponent(content.email).replace(/%40/g, '@')}${query ? `?${query}` : ''}`;
      break;
    }
    case 'phone':
      if (
        !/^\+?[\d().\s-]{1,63}$/.test(content.phone) ||
        !/\d/.test(content.phone)
      )
        throw new Error(
          'Enter a phone number containing digits and optional +, spaces, parentheses, or hyphens.',
        );
      payload = `tel:${content.phone.replace(/[().\s-]/g, '')}`;
      break;
    case 'url': {
      let url: URL;
      try {
        url = new URL(content.text);
      } catch {
        throw new Error(
          'Enter a complete URL starting with https:// or http://.',
        );
      }
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password
      )
        throw new Error('Use an HTTP(S) URL without embedded credentials.');
      payload = url.href;
      break;
    }
    default:
      payload = content.text;
  }
  if (!payload.trim()) throw new Error('Enter content for your QR code.');
  if (new TextEncoder().encode(payload).length > 2000)
    throw new Error(
      'QR content is limited to 2000 UTF-8 bytes. Reduce the content if it exceeds QR capacity.',
    );
  return payload;
}

function luminance(hex: string) {
  if (!/^#[\da-f]{6}$/i.test(hex))
    throw new Error('Choose valid six-digit QR colors.');
  const rgb = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

export async function validateQRDesign(content: QRContent, design: QRDesign) {
  if (
    !Number.isInteger(design.size) ||
    design.size < 128 ||
    design.size > 2048 ||
    !Number.isInteger(design.margin) ||
    design.margin < 4 ||
    design.margin > 16
  )
    throw new Error(
      'QR size must be 128-2048 pixels and the quiet-zone margin 4-16 modules.',
    );
  if (!['L', 'M', 'Q', 'H'].includes(design.correction))
    throw new Error('Choose a supported QR error correction level.');
  const dark = luminance(design.foreground),
    light = luminance(design.background);
  if (dark >= light || (light + 0.05) / (dark + 0.05) < 4.5)
    throw new Error(
      'Use a dark foreground on a light background with at least 4.5:1 contrast.',
    );
  if (design.gradient && design.gradient !== 'none') {
    const second = luminance(design.gradientColor ?? '');
    if (second >= light || (light + 0.05) / (second + 0.05) < 4.5)
      throw new Error(
        'Both gradient colors must have at least 4.5:1 contrast against the background.',
      );
  }
  if (
    design.logo &&
    (design.correction !== 'H' ||
      !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(design.logo) ||
      design.logo.length > 1_000_000)
  )
    throw new Error(
      'A logo requires high error correction and a locally processed PNG.',
    );
  const { default: QRCode } = await import('qrcode');
  const payload = qrPayload(content);
  const symbol = QRCode.create(
    [{ data: new TextEncoder().encode(payload), mode: 'byte' }],
    {
      errorCorrectionLevel: design.correction,
    },
  );
  const modules = symbol.modules.size;
  if (design.size < (modules + design.margin * 2) * 3)
    throw new Error(
      'Increase the output size so each QR module has at least three pixels.',
    );
  return { payload, modules };
}

export async function qrSVG(content: QRContent, design: QRDesign) {
  const { payload, modules } = await validateQRDesign(content, design);
  const { default: QRCode } = await import('qrcode');
  let svg = await QRCode.toString(
    [{ data: new TextEncoder().encode(payload), mode: 'byte' }],
    {
      type: 'svg',
      width: design.size,
      margin: design.margin,
      errorCorrectionLevel: design.correction,
      color: { dark: design.foreground, light: design.background },
    },
  );
  if (design.logo) {
    const side = modules + design.margin * 2;
    const size = modules * 0.15;
    const start = (side - size) / 2;
    svg = svg.replace(
      '</svg>',
      `<rect x="${start - 0.5}" y="${start - 0.5}" width="${size + 1}" height="${size + 1}" fill="${design.background}"/><image href="${design.logo}" x="${start}" y="${start}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/></svg>`,
    );
  }
  return { svg, payload };
}

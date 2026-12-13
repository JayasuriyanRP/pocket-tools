export type QRPreset = 'text' | 'url' | 'wifi' | 'email' | 'phone';
export interface QRContent {
  preset: QRPreset;
  text: string;
  ssid: string;
  password: string;
  security: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
  email: string;
  subject: string;
  body: string;
  phone: string;
}
export interface QRDesign {
  size: number;
  margin: number;
  correction: 'L' | 'M' | 'Q' | 'H';
  foreground: string;
  background: string;
  logo: string;
  dots?:
    | 'square'
    | 'dots'
    | 'rounded'
    | 'classy'
    | 'classy-rounded'
    | 'extra-rounded';
  cornersSquare?: 'square' | 'dot' | 'extra-rounded';
  cornersDot?: 'square' | 'dot';
  gradient?: 'none' | 'linear' | 'radial';
  gradientColor?: string;
}
export interface QRSession {
  content: QRContent;
  design: QRDesign;
}

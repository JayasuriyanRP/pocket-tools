export interface Point {
  x: number;
  y: number;
}

export interface Rectangle extends Point {
  width: number;
  height: number;
}
interface ShapeMark {
  id: string;
  rectangle: Rectangle;
  filled: boolean;
  color: string;
  size: number;
}

export type Mark =
  | {
      id: string;
      kind: 'text';
      point: Point;
      text: string;
      color: string;
      size: number;
    }
  | {
      id: string;
      kind: 'draw' | 'highlight' | 'signature';
      points: Point[];
      color: string;
      size: number;
    }
  | (ShapeMark & { kind: 'rectangle' })
  | (ShapeMark & { kind: 'ellipse' })
  | {
      id: string;
      kind: 'image';
      rectangle: Rectangle;
      dataURL: string;
      image: HTMLImageElement;
      color: string;
      size: number;
    };

export type MarkTool =
  | 'select'
  | 'text'
  | 'draw'
  | 'highlight'
  | 'signature'
  | 'rectangle'
  | 'ellipse';

export interface ImageEdits {
  crop: Rectangle;
  width: number;
  rotation: number;
  brightness: number;
  contrast: number;
  saturation: number;
  flipX?: boolean;
  flipY?: boolean;
  filter?: 'none' | 'grayscale' | 'sepia' | 'vintage';
  marks: Mark[];
}

export interface EditorPage {
  id: string;
  index: number;
  rotation: number;
  selected: boolean;
  marks: Mark[];
}
export interface EditorHistoryState<T> {
  current: T;
  past: T[];
  future: T[];
}

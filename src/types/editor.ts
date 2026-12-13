export interface Point {
  x: number;
  y: number;
}

export interface Rectangle extends Point {
  width: number;
  height: number;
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
    };

export type MarkTool = 'select' | 'text' | 'draw' | 'highlight' | 'signature';

export interface ImageEdits {
  crop: Rectangle;
  width: number;
  rotation: number;
  brightness: number;
  contrast: number;
  saturation: number;
  marks: Mark[];
}

export interface EditorPage {
  id: string;
  index: number;
  rotation: number;
  selected: boolean;
  marks: Mark[];
}

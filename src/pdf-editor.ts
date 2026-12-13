import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  LineCapStyle,
  pushGraphicsState,
  popGraphicsState,
  setLineCap,
} from 'pdf-lib';
import type { EditorPage, Point } from './types/editor.ts';
import type { OutputFile } from './types/processing.ts';

export async function exportEditedPDF(
  bytes: Uint8Array,
  pages: EditorPage[],
  split: boolean,
): Promise<OutputFile[]> {
  const selected = pages.filter((page) => page.selected);
  if (!selected.length) throw new Error('Select at least one page to export.');
  const source = await PDFDocument.load(bytes);
  const groups = split ? selected.map((page) => [page]) : [selected];
  const output: OutputFile[] = [];
  for (const [groupIndex, group] of groups.entries()) {
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.Helvetica);
    for (const entry of group) {
      if (
        !Number.isInteger(entry.index) ||
        entry.index < 0 ||
        entry.index >= source.getPageCount() ||
        ![0, 90, 180, 270].includes(entry.rotation)
      )
        throw new Error('Invalid page or rotation in the editor.');
      const [page] = await document.copyPages(source, [entry.index]);
      const angle = (page.getRotation().angle + entry.rotation) % 360;
      const { x, y, width, height } = page.getCropBox();
      const displayedHeight = angle % 180 ? width : height;
      const displayedWidth = angle % 180 ? height : width;
      function point(position: Point) {
        switch (angle) {
          case 90:
            return { x: x + position.y * width, y: y + position.x * height };
          case 180:
            return {
              x: x + (1 - position.x) * width,
              y: y + position.y * height,
            };
          case 270:
            return {
              x: x + (1 - position.y) * width,
              y: y + (1 - position.x) * height,
            };
          default:
            return {
              x: x + position.x * width,
              y: y + (1 - position.y) * height,
            };
        }
      }
      for (const mark of entry.marks) {
        if (
          !/^#[\da-f]{6}$/i.test(mark.color) ||
          !Number.isFinite(mark.size) ||
          mark.size <= 0 ||
          mark.size > 0.2
        )
          throw new Error('Invalid annotation color or size.');
        const color = rgb(
          parseInt(mark.color.slice(1, 3), 16) / 255,
          parseInt(mark.color.slice(3, 5), 16) / 255,
          parseInt(mark.color.slice(5, 7), 16) / 255,
        );
        if (mark.kind === 'text') {
          try {
            font.encodeText(mark.text);
          } catch {
            throw new Error(
              'PDF text supports Western Latin characters. Use drawing for characters not supported by Helvetica.',
            );
          }
          page.drawText(mark.text, {
            ...point({ x: mark.point.x, y: mark.point.y + mark.size * 0.8 }),
            font,
            size: mark.size * displayedHeight,
            color,
            rotate: degrees(angle),
          });
        } else if (mark.kind === 'image') {
          const r = mark.rectangle;
          const image = await document.embedPng(mark.dataURL);
          page.drawImage(image, {
            ...point({ x: r.x, y: r.y + r.height }),
            width: r.width * displayedWidth,
            height: r.height * displayedHeight,
            rotate: degrees(angle),
          });
        } else if (mark.kind === 'rectangle' || mark.kind === 'ellipse') {
          const r = mark.rectangle;
          const pathPoint = (position: Point) => {
            const p = point(position);
            return `${p.x} ${-p.y}`;
          };
          let path: string;
          if (mark.kind === 'rectangle') {
            path = `M ${pathPoint(r)} L ${pathPoint({ x: r.x + r.width, y: r.y })} L ${pathPoint({ x: r.x + r.width, y: r.y + r.height })} L ${pathPoint({ x: r.x, y: r.y + r.height })} Z`;
          } else {
            const cx = r.x + r.width / 2,
              cy = r.y + r.height / 2,
              rx = r.width / 2,
              ry = r.height / 2,
              k = 0.5522847498;
            path = `M ${pathPoint({ x: cx + rx, y: cy })} C ${pathPoint({ x: cx + rx, y: cy + k * ry })} ${pathPoint({ x: cx + k * rx, y: cy + ry })} ${pathPoint({ x: cx, y: cy + ry })} C ${pathPoint({ x: cx - k * rx, y: cy + ry })} ${pathPoint({ x: cx - rx, y: cy + k * ry })} ${pathPoint({ x: cx - rx, y: cy })} C ${pathPoint({ x: cx - rx, y: cy - k * ry })} ${pathPoint({ x: cx - k * rx, y: cy - ry })} ${pathPoint({ x: cx, y: cy - ry })} C ${pathPoint({ x: cx + k * rx, y: cy - ry })} ${pathPoint({ x: cx + rx, y: cy - k * ry })} ${pathPoint({ x: cx + rx, y: cy })} Z`;
          }
          page.drawSvgPath(path, {
            x: 0,
            y: 0,
            borderColor: color,
            borderWidth: mark.size * displayedHeight,
            color: mark.filled ? color : undefined,
          });
        } else {
          if (!mark.points.length) continue;
          const path = mark.points
            .map((position, index) => {
              const { x, y } = point(position);
              return `${index ? 'L' : 'M'} ${x} ${-y}`;
            })
            .join(' ');
          page.pushOperators(
            pushGraphicsState(),
            setLineCap(LineCapStyle.Round),
          );
          page.drawSvgPath(path, {
            x: 0,
            y: 0,
            borderColor: color,
            borderWidth: mark.size * displayedHeight,
            borderOpacity: mark.kind === 'highlight' ? 0.3 : 1,
          });
          page.pushOperators(popGraphicsState());
        }
      }
      page.setRotation(degrees(angle));
      document.addPage(page);
    }
    output.push({
      name: split ? `edited-page-${groupIndex + 1}.pdf` : 'edited-document.pdf',
      blob: new Blob([new Uint8Array(await document.save())], {
        type: 'application/pdf',
      }),
    });
  }
  return output;
}

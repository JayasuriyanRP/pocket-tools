import assert from 'node:assert/strict';
import test from 'node:test';
import { EditorEngine } from '@ascentsparksoftware/react-image-editor';

test('resizing a cropped image preserves scene edits and fits the crop into the viewport', () => {
  const image = { left: 500, top: 250, scaleX: 2, flipX: true };
  const region = { left: 200, top: 100, width: 600, height: 300 };
  let transform;
  let refits = 0;
  const engine = {
    baseImage: image,
    cropRegion: region,
    canvas: {
      setDimensions: (size) =>
        assert.deepEqual(size, { width: 300, height: 200 }),
      setViewportTransform: (value) => {
        transform = value;
      },
      requestRenderAll() {},
    },
    fitBaseImage: () => {
      refits++;
    },
  };
  EditorEngine.prototype.setSize.call(engine, 300, 200);
  assert.equal(refits, 0);
  assert.deepEqual(image, { left: 500, top: 250, scaleX: 2, flipX: true });
  assert.equal(engine.cropRegion, region);
  const [zoom, , , , x, y] = transform;
  assert.equal((region.left + region.width / 2) * zoom + x, 150);
  assert.equal((region.top + region.height / 2) * zoom + y, 100);
  assert.ok(region.left * zoom + x >= 0);
  assert.ok((region.left + region.width) * zoom + x <= 300);
  assert.ok(region.top * zoom + y >= 0);
  assert.ok((region.top + region.height) * zoom + y <= 200);
});

test('changing crop aspect respects camera zoom and pan after a viewport resize', () => {
  const image = { set: (value) => Object.assign(image, value), setCoords() {} };
  const engine = {
    baseImage: image,
    imageCropFitMode: 'contain',
    canvas: {
      getWidth: () => 300,
      getHeight: () => 200,
      getZoom: () => 0.42,
      viewportTransform: [0.42, 0, 0, 0.42, -60, -5],
    },
    coverScaleFor: () => 2,
    containScaleFor: () => 1,
    clampImageToFrame() {},
  };
  EditorEngine.prototype.setImageCropFrame.call(engine, 1);
  assert.ok(Math.abs(image.left - 500) < 1e-6);
  assert.ok(Math.abs(image.top - 250) < 1e-6);
  assert.ok(Math.abs(engine.cropRegion.width - 400) < 1e-6);
  assert.ok(Math.abs(engine.cropRegion.height - 400) < 1e-6);
});
test('native image imports reject unsupported and oversized files before decoding', async () => {
  for (const source of [
    new Blob(['<svg/>'], { type: 'image/svg+xml' }),
    new Blob([new Uint8Array(20 * 1024 ** 2 + 1)], { type: 'image/png' }),
  ]) {
    await assert.rejects(
      () => EditorEngine.prototype.loadImage.call({}, source),
      /PNG, JPG, or WebP image up to 20 MB/,
    );
  }
});
test('native image imports dispose oversized decoded images before replacing scene edits', async () => {
  let disposed = false;
  const engine = {
    resolveImportUrl: async () => 'data:image/png;base64,AA==',
    fabric: {
      FabricImage: {
        fromURL: async () => ({
          width: 8193,
          height: 1,
          dispose() {
            disposed = true;
          },
        }),
      },
    },
  };
  await assert.rejects(
    () =>
      EditorEngine.prototype.loadImage.call(
        engine,
        new Blob(['image'], { type: 'image/png' }),
      ),
    /32 megapixels/,
  );
  assert.equal(disposed, true);
});

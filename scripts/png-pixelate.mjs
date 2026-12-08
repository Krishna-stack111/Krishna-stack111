import zlib from 'node:zlib';

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Decodes a non-interlaced PNG buffer into an RGBA pixel grid and returns
 * a downsampled grayscale pixel matrix [rows][cols] with values 0..255.
 */
export function pngToPixelGrid(buffer, targetSize = 22) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i++) {
    if (buffer[i] !== sig[i]) {
      throw new Error('Not a valid PNG buffer');
    }
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette = null;
  const idatChunks = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'PLTE') {
      palette = data;
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (interlace !== 0 || bitDepth !== 8) {
    throw new Error(`Unsupported PNG format (interlace=${interlace}, bitDepth=${bitDepth})`);
  }

  const channelsMap = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const bpp = channelsMap[colorType];
  if (!bpp) {
    throw new Error(`Unsupported PNG colorType=${colorType}`);
  }

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * bpp;
  const pixels = new Uint8Array(height * stride);

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const outStart = y * stride;

    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + x];
      const a = x >= bpp ? pixels[outStart + x - bpp] : 0;
      const b = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const c = y > 0 && x >= bpp ? pixels[(y - 1) * stride + x - bpp] : 0;

      let recon = val;
      if (filter === 1) recon = (val + a) & 0xff;
      else if (filter === 2) recon = (val + b) & 0xff;
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paethPredictor(a, b, c)) & 0xff;
      pixels[outStart + x] = recon;
    }
  }

  const gray = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * bpp;
      let r = 0, g = 0, b = 0, a = 255;
      if (colorType === 0) {
        r = g = b = pixels[idx];
      } else if (colorType === 2) {
        r = pixels[idx];
        g = pixels[idx + 1];
        b = pixels[idx + 2];
      } else if (colorType === 3 && palette) {
        const pi = pixels[idx] * 3;
        r = palette[pi] ?? 0;
        g = palette[pi + 1] ?? 0;
        b = palette[pi + 2] ?? 0;
      } else if (colorType === 4) {
        r = g = b = pixels[idx];
        a = pixels[idx + 1];
      } else if (colorType === 6) {
        r = pixels[idx];
        g = pixels[idx + 1];
        b = pixels[idx + 2];
        a = pixels[idx + 3];
      }
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) * (a / 255);
      gray[y * width + x] = lum;
    }
  }

  const grid = [];
  for (let ty = 0; ty < targetSize; ty++) {
    const row = [];
    const y0 = Math.floor((ty * height) / targetSize);
    const y1 = Math.max(y0 + 1, Math.floor(((ty + 1) * height) / targetSize));
    for (let tx = 0; tx < targetSize; tx++) {
      const x0 = Math.floor((tx * width) / targetSize);
      const x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * width) / targetSize));
      let sum = 0;
      let count = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          sum += gray[yy * width + xx];
          count++;
        }
      }
      row.push(Math.round(sum / Math.max(1, count)));
    }
    grid.push(row);
  }

  return grid;
}

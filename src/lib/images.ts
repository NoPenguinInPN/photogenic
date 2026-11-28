export const FULL_MAX = 1024;
export const THUMB_MAX = 256;

export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

type Source = ImageBitmap | HTMLImageElement;

async function decode(file: Blob): Promise<Source> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // fall back to <img>
    }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not open this image.'));
    };
    img.src = url;
  });
}

function render(src: Source, w: number, h: number, max: number, quality: number) {
  const size = fitWithin(w, h, max);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot resize images.');
  ctx.drawImage(src, 0, 0, size.width, size.height);
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), ...size };
}

export async function prepareImage(file: Blob): Promise<{ full: string; thumb: string; width: number; height: number }> {
  const src = await decode(file);
  const w = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const h = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const full = render(src, w, h, FULL_MAX, 0.85);
  const thumb = render(src, w, h, THUMB_MAX, 0.7);
  if (!(src instanceof HTMLImageElement)) src.close();
  return { full: full.dataUrl, thumb: thumb.dataUrl, width: full.width, height: full.height };
}

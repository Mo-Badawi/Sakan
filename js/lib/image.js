// Downscale photos in the browser before upload: faster on mobile data, cheaper storage.
export async function resizeImage(file, { maxSize = 1600, quality = 0.82 } = {}) {
  if (!file.type.startsWith('image/')) throw new Error('NOT_AN_IMAGE');
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('NOT_AN_IMAGE');
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
  if (!blob) throw new Error('NOT_AN_IMAGE');
  return blob;
}

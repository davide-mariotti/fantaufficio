// The photo of a capture never leaves the phone as it was taken: it is shrunk, faces are covered
// with a mosaic here in the browser, and only then sent. The face model (face-api, ~1 MB) loads only when needed.
const MAX_SIDE = 960;
const QUALITY = 0.72;
let detector;

function loadDetector() {
  detector ??= import('@vladmandic/face-api').then(async (faceapi) => {
    await faceapi.nets.tinyFaceDetector.loadFromUri(import.meta.env.BASE_URL + 'models');
    return (canvas) => faceapi.detectAllFaces(canvas, new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.35 }));
  });
  detector.catch(() => { detector = undefined; });
  return detector;
}

// Older Safari lacks createImageBitmap options: an <img> does the same job, rotation included.
async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export async function readPhoto(file) {
  const image = await decode(file);
  const w = image.width || image.naturalWidth;
  const h = image.height || image.naturalHeight;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close?.();
  return canvas;
}

// Mosaic over a rectangle: shrink it, then stretch it back without smoothing.
export function pixelate(canvas, x, y, w, h) {
  x = Math.max(0, Math.round(x));
  y = Math.max(0, Math.round(y));
  w = Math.min(canvas.width - x, Math.round(w));
  h = Math.min(canvas.height - y, Math.round(h));
  if (w < 2 || h < 2) return;
  const block = Math.max(8, Math.round(Math.max(w, h) / 9));
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(w / block));
  small.height = Math.max(1, Math.round(h / block));
  small.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, small.width, small.height);
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, small.width, small.height, x, y, w, h);
  ctx.restore();
}

// Returns how many faces it covered, or -1 if the model could not load (the user covers them by hand).
export async function coverFaces(canvas) {
  try {
    const detect = await loadDetector();
    const faces = await detect(canvas);
    for (const { box } of faces) {
      const pad = box.width * 0.25;
      pixelate(canvas, box.x - pad, box.y - pad * 1.4, box.width + pad * 2, box.height + pad * 2.4);
    }
    return faces.length;
  } catch (e) {
    console.error('face detection', e);
    return -1;
  }
}

// A square around the point touched, a fifth of the short side.
export function coverAt(canvas, x, y) {
  const size = Math.min(canvas.width, canvas.height) / 5;
  pixelate(canvas, x - size / 2, y - size / 2, size, size);
}

// Firestore allows 700 KB per photo (firestore.rules): busy photos get squeezed harder.
export function toJpeg(canvas) {
  let data;
  for (const q of [QUALITY, 0.55, 0.4]) {
    data = canvas.toDataURL('image/jpeg', q);
    if (data.length < 650000) break;
  }
  return data;
}

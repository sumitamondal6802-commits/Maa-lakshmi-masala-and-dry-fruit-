import { VALIDATION } from '../types';

const ALLOWED_IMAGE_URL_PREFIXES = [
  '/src/assets/',
  'https://',
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
];

export function isValidProductImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed === '') return true;
  if (trimmed.length > VALIDATION.MAX_PRODUCT_IMAGE_URL_LEN) return false;
  return ALLOWED_IMAGE_URL_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

/**
 * Compresses and resizes a user-selected image File into a compact JPEG Data URL
 * strictly bounded below Firestore's product imageUrl size limit.
 */
export async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('অনুগ্রহ করে একটি বৈধ ছবির ফাইল (JPG, PNG বা WebP) নির্বাচন করুন।');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('ছবির আকার ১২ MB-এর বেশি। অনুগ্রহ করে ছোট ছবি নির্বাচন করুন।');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ছবিটি পড়া যায়নি। অন্য ছবি চেষ্টা করুন।'));
      el.src = objectUrl;
    });

    const maxDim = 640;
    let targetW = img.naturalWidth || img.width;
    let targetH = img.naturalHeight || img.height;

    if (targetW > maxDim || targetH > maxDim) {
      const ratio = Math.min(maxDim / targetW, maxDim / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('ছবি প্রসেস করতে সমস্যা হয়েছে।');
    }

    // Fill soft neutral background for transparent PNGs
    ctx.fillStyle = '#F2F4F1';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const qualities = [0.8, 0.7, 0.58, 0.45];
    for (const quality of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= VALIDATION.MAX_PRODUCT_IMAGE_URL_LEN) {
        return dataUrl;
      }
    }

    // Final smaller resize pass if image was unusually dense
    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.width = Math.max(1, Math.round(targetW * 0.65));
    fallbackCanvas.height = Math.max(1, Math.round(targetH * 0.65));
    const fallbackCtx = fallbackCanvas.getContext('2d');
    if (!fallbackCtx) {
      throw new Error('ছবি কম্প্রেস করতে সমস্যা হয়েছে।');
    }
    fallbackCtx.fillStyle = '#F2F4F1';
    fallbackCtx.fillRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
    fallbackCtx.drawImage(img, 0, 0, fallbackCanvas.width, fallbackCanvas.height);

    const smallerDataUrl = fallbackCanvas.toDataURL('image/jpeg', 0.6);
    if (smallerDataUrl.length <= VALIDATION.MAX_PRODUCT_IMAGE_URL_LEN) {
      return smallerDataUrl;
    }

    throw new Error('ছবিটি অনেক বড়। অনুগ্রহ করে আরও ছোট আকারের ছবি আপলোড করুন।');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

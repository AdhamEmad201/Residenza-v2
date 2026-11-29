/**
 * Client-side image compression & resizing via HTML5 Canvas.
 * Ensures large smartphone photos (e.g. 12MB+) are resized to max 1920px width
 * and compressed to JPEG/WebP (quality 0.85) before uploading via FormData.
 */
export async function compressPropertyImage(
  file: File,
  maxWidth = 1920,
  quality = 0.85
): Promise<File> {
  if (typeof window === 'undefined' || !file.type.startsWith('image/')) {
    return file;
  }

  // Skip small already-optimized images (< 400KB) unless they might exceed dimensions
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Failed to load image for compression'));
      element.src = objectUrl;
    });

    const naturalWidth = img.naturalWidth || img.width;
    const naturalHeight = img.naturalHeight || img.height;

    if (naturalWidth <= maxWidth && file.size <= 1.5 * 1024 * 1024) {
      return file;
    }

    const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
    const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return file;
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const outputMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const outputExt = outputMime === 'image/webp' ? 'webp' : 'jpg';

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, outputMime, quality);
    });

    if (!blob) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'property-image';
    return new File([blob], `${baseName}.${outputExt}`, {
      type: outputMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressPropertyImages(files: File[]): Promise<File[]> {
  return Promise.all(files.map((file) => compressPropertyImage(file)));
}

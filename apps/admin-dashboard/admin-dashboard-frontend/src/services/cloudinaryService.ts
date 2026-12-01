/**
 * Cloudinary image upload service for Fillkart Admin Dashboard.
 * 
 * Supports:
 * 1. Unsigned Cloudinary direct client-side upload via VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET.
 * 2. Graceful fallback to client-side Data URL preview if Cloudinary credentials are not configured or upload fails.
 */

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const rawResult = e.target?.result as string;
      if (!rawResult) {
        resolve('');
        return;
      }
      const img = new Image();
      img.onload = () => {
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } else {
          resolve(rawResult);
        }
      };
      img.onerror = () => resolve(rawResult);
      img.src = rawResult;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export async function uploadToCloudinary(file: File): Promise<string> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'fillkart_products';

  // If Cloudinary cloud name is not configured in .env, fallback to local Data URL
  if (!cloudName) {
    console.info('Cloudinary cloud name (VITE_CLOUDINARY_CLOUD_NAME) not set, using Data URL fallback.');
    return fileToDataUrl(file);
  }

  try {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);
    formData.append('folder', 'fillkart/products');

    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errJson = await response.json().catch(() => ({}));
      console.warn('Cloudinary upload returned non-200, falling back to Data URL:', errJson);
      return fileToDataUrl(file);
    }

    const data = await response.json();
    return data.secure_url || data.url || fileToDataUrl(file);
  } catch (err) {
    console.warn('Cloudinary upload network error, falling back to Data URL:', err);
    return fileToDataUrl(file);
  }
}

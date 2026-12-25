import { toast } from '@weasel-js/ui/components/Toast';
import { fileToBase64, getImageDimensions, guessMimeType } from './imageUtils';
import type { PendingImage } from './imageInsert';

/** An image file read and sized to fit the label with a margin. A label of
 *  automatic length has none to fit yet, so pass Infinity. Throws when the
 *  browser can't decode it. */
export async function readImageFile(file: File, labelLength: number, paperHeight: number): Promise<PendingImage> {
  const mimeType = file.type || guessMimeType(file.name);
  const src = await fileToBase64(file);
  const dims = await getImageDimensions(src, mimeType, Math.max(labelLength - 20, labelLength / 2), paperHeight - 10);
  return { src, originalName: file.name, mimeType, defaultWidth: dims.width, defaultHeight: dims.height };
}

export function toastUnreadableImage(file: File) {
  toast.danger('Image not readable', {
    description: `Chrome may not decode "${file.name}". Try a PNG or JPEG.`,
  });
}

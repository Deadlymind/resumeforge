import { t } from "../i18n";

const SIZE = 480;
const MAX_BYTES = 20 * 1024 * 1024;

/**
 * Reads an image file, crops it to a square and returns a small JPEG data URL (about 30–60 KB) that fits
 * comfortably in localStorage. In an upright picture the head is above the middle, so more goes at the bottom.
 */
export async function fileToPhoto(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error(t("Choose a PNG, JPEG or WebP image."));
  if (file.size > MAX_BYTES) throw new Error(t("That image is larger than 20 MB."));
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(t("That image could not be read.")));
      el.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error(t("That image could not be read."));
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(SIZE, side);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(t("Your browser could not process the image."));
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) * 0.3, side, side, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

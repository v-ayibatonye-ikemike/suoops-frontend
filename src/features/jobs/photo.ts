/** Shrinks a camera photo in the browser before upload (the server re-encodes and strips metadata too). */
export async function preparePhoto(file: File): Promise<string> {
  if ((file.type && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) || file.size > 15 * 1024 * 1024) {
    throw new Error("Choose a JPEG, PNG or WebP photo up to 15 MB.");
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This photo could not be read. Try taking it again.");
  });
  try {
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Photo preview unavailable.");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const encoded = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
    if (!encoded || encoded.length > 600_000) throw new Error("This photo is too large. Try again with less detail.");
    return encoded;
  } finally {
    bitmap.close();
  }
}

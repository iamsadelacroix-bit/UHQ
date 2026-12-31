/** Scales a photo down to a small JPEG so large phone pictures can be saved. */
export async function shrinkImage(file: File, maxChars = 450_000): Promise<string> {
  const bitmap = await createImageBitmap(file);
  let edge = 1200;
  let output = "";
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    output = canvas.toDataURL("image/jpeg", 0.8);
    if (output.length <= maxChars) break;
    edge = Math.round(edge * 0.75);
  }
  bitmap.close();
  return output;
}

import sharp from "sharp";
export async function proofImage(bytes: Buffer) {
  if (
    bytes.length > 4194304 ||
    !(
      bytes.subarray(0, 3).toString("hex") === "ffd8ff" ||
      bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
    )
  )
    throw Error("format");
  const image = sharp(bytes, { limitInputPixels: 24000000, failOn: "warning" });
  const meta = await image.metadata();
  if (!["jpeg", "png"].includes(meta.format) || (meta.pages ?? 1) > 1)
    throw Error("format");
  const jpeg = await image
    .rotate()
    .resize(1800, 1800, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "white" })
    .jpeg({ quality: 83 })
    .toBuffer();
  if (jpeg.length > 750000) throw Error("size");
  return jpeg;
}

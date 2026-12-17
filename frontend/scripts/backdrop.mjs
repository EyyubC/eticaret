import sharp from "sharp";

// Only smooth, near-neutral regions reachable from the frame are backdrop.
// Work on a small mask so fine highlights on buckles stay inside the product.
export async function backdrop(input) {
  const { data, info: { width: w, height: h } } = await sharp(input)
    .resize(480, 480, { fit: "inside", withoutEnlargement: true })
    .removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const mask = Buffer.alloc(w * h);
  const queue = new Uint32Array(mask.length);
  let end = 0;
  function visit(p) {
    if (mask[p]) return;
    const i = p * 3;
    const lo = Math.min(data[i], data[i + 1], data[i + 2]);
    const hi = Math.max(data[i], data[i + 1], data[i + 2]);
    if (lo < 155 || hi - lo > 12) return;
    mask[p] = 255;
    queue[end++] = p;
  }
  for (let x = 0; x < w; x++) {
    visit(x);
    visit(mask.length - w + x);
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + w - 1);
  }
  function extend(p, next) {
    const ahead = next + (next - p);
    const sameRow = Math.floor(p / w) === Math.floor(ahead / w);
    if (mask[next]) return;
    for (let c = 0; c < 3; c++) {
      if (Math.abs(data[p * 3 + c] - data[next * 3 + c]) > 3) return;
      if ((sameRow || Math.abs(next - p) === w) && ahead >= 0 && ahead < mask.length &&
          Math.abs(data[p * 3 + c] - data[ahead * 3 + c]) > 5) return;
    }
    visit(next);
  }
  for (let k = 0; k < end; k++) {
    const p = queue[k];
    if (p % w) extend(p, p - 1);
    if (p % w !== w - 1) extend(p, p + 1);
    if (p >= w) extend(p, p - w);
    if (p < mask.length - w) extend(p, p + w);
  }
  // Feather the transition and retain darker contact shadows.
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    const x = p % w;
    const edge = Math.min(1, x / 32, (w - 1 - x) / 32);
    const shadow = Math.min(1, Math.max(0, (210 - data[p * 3 + 1]) / 55));
    // Reduce correction inside bright scenes where ivory and silver meet white.
    const y = Math.floor(p / w);
    const interior = Math.min(edge, y / 32, (h - 1 - y) / 32);
    const white = Math.min(1, Math.max(0, (data[p * 3 + 1] - 242) / 10));
    mask[p] = Math.round(255 * (1 - edge * shadow) * (1 - interior * white * 0.2));
  }
  return { mask, width: w, height: h };
}

export async function renderStudio(input) {
  const { mask, width, height } = await backdrop(input);
  const source = sharp(input);
  const { width: W, height: H } = await source.metadata();
  const alpha = await sharp(mask, { raw: { width, height, channels: 1 } })
    .resize(W, H, { fit: "fill" }).blur(Math.max(1, W / width)).greyscale().raw().toBuffer();
  const layer = await sharp({ create: { width: W, height: H, channels: 3, background: "#f8f6f4" } })
    .joinChannel(alpha, { raw: { width: W, height: H, channels: 1 } })
    .raw().toBuffer({ resolveWithObject: true });
  return source.composite([{ input: layer.data, raw: layer.info }]).webp({ quality: 94, effort: 2 }).toBuffer();
}

import { src } from "./workspace";
export const papers = {
  Paper: "#faf4e9",
  Blush: "#ead0ca",
  Sage: "#c7cebb",
  Ink: "#292837",
  Linen: "#dbc4aa",
  Marble: "#ededef",
};
export function paper(name) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1600;
  const c = canvas.getContext("2d");
  c.fillStyle = papers[name] || papers.Paper;
  c.fillRect(0, 0, 1600, 1600);
  if (name === "Linen" || name === "Marble") {
    c.strokeStyle = "#53362218";
    const linen = name === "Linen";
    for (let i = -800; i < 2400; i += linen ? 6 : 143) {
      c.beginPath();
      c.moveTo(i, 0);
      if (linen) {
        c.lineTo(i, 1600);
        c.moveTo(0, i);
        c.lineTo(1600, i);
      } else {
        c.bezierCurveTo(i - 700, 550, i + 700, 550, i - 450, 1600);
      }
      c.stroke();
    }
  }
  return canvas;
}
export function layerImage(item, garments) {
  const key = item.garment || item.source;
  if (key) {
    if (key.startsWith("data:image/")) return key;
    const g = garments.find((g) => g._id === key);
    return g ? src(g) : "";
  }
  const c = document.createElement("canvas");
  c.width = c.height = 800;
  const ctx = c.getContext("2d");
  ctx.fillStyle = item.colour || "#6d2036";
  if (item.text === "Tape") ctx.fillRect(0, 340, 800, 120);
  else if (item.text) {
    ctx.font = "italic 148px Georgia";
    ctx.textAlign = "center";
    ctx.fillText(item.text, 400, 445, 780);
  } else {
    ctx.beginPath();
    ctx.arc(400, 400, 398, 0, Math.PI * 2);
    ctx.fill();
  }
  return c.toDataURL();
}
async function load(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
export async function renderLook(items, garments, bg) {
  const canvas = paper(bg),
    ctx = canvas.getContext("2d");
  for (const i of items) {
    const image = await load(layerImage(i, garments));
    const scale =
      (i.size * 16) / Math.max(image.naturalWidth, image.naturalHeight);
    ctx.save();
    ctx.translate(i.x * 16, i.y * 16);
    ctx.rotate((i.angle * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
    ctx.restore();
  }
  return canvas;
}
export async function download(items, garments, bg, name, warn) {
  try {
    const canvas = await renderLook(items, garments, bg);
    const link = document.createElement("a");
    link.download = (name || "Vestiaire") + ".png";
    link.href = canvas.toDataURL();
    link.click();
  } catch {
    warn("Could not export. Check for missing pictures.");
  }
}
export async function preview(file) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5242880
  )
    throw Error("Choose a JPEG, PNG or WebP up to 5 MB.");
  const url = URL.createObjectURL(file);
  try {
    const canvas = await sample(url, 800);
    return canvas.toDataURL("image/webp", 0.78);
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function sample(url, size) {
  const img = await load(url);
  const c = document.createElement("canvas"),
    scale = Math.min(1, size / Math.max(img.width, img.height));
  c.width = Math.max(1, img.width * scale);
  c.height = Math.max(1, img.height * scale);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c;
}
export async function colours(url) {
  const c = await sample(url, 90),
    d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  const bins = {};
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 150) continue;
    const key =
      "#" +
      [...d.slice(i, i + 3)]
        .map((n) => (Math.floor(n / 32) * 32 + 16).toString(16))
        .join("");
    bins[key] = (bins[key] || 0) + 1;
  }
  return Object.keys(bins)
    .sort((a, b) => bins[b] - bins[a])
    .slice(0, 5);
}
export async function cutout(url) {
  const canvas = await sample(url, 1200),
    ctx = canvas.getContext("2d"),
    { width: w, height: h } = canvas;
  const im = ctx.getImageData(0, 0, w, h),
    d = im.data,
    queue = [];
  function visit(n) {
    const i = n * 4;
    if (!d[i + 3] || Math.min(d[i], d[i + 1], d[i + 2]) < 215) return;
    d[i + 3] = 0;
    queue.push(n);
  }
  for (let x = 0; x < w; x++) {
    visit(x);
    visit(w * (h - 1) + x);
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + w - 1);
  }
  while (queue.length) {
    const n = queue.pop();
    if (n % w) visit(n - 1);
    if (n % w !== w - 1) visit(n + 1);
    visit(n - w);
    visit(n + w);
  }
  ctx.putImageData(im, 0, 0);
  return canvas.toDataURL("image/webp", 0.94);
}

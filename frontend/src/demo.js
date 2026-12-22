import { catalog } from "./catalog";
import { edits } from "./edits";
import { layout } from "./stylist";
import { piecesFor } from "./styling";
const id = () => crypto.randomUUID().replaceAll("-", "").slice(0, 24);
const now = () => new Date().toISOString();
let db;
export function sample(style) {
  const garments = catalog.map((g, i) => ({
    ...g,
    _id: id(),
    updatedAt: now(),
    owned: i % 4 === 0,
    price: i % 4 === 0 ? 600 + i * 3 : undefined,
  }));
  const looks = edits
    .filter((e) => e.style === style && piecesFor(e, garments))
    .slice(0, 4);
  const outfits = looks.map((e) => ({
    _id: id(),
    name: e.name,
    aesthetic: e.style,
    occasion: e.occasion,
    updatedAt: now(),
    items: layout(piecesFor(e, garments)),
  }));
  for (const look of looks)
    for (const g of piecesFor(look, garments).filter(Boolean)) {
      g.owned = true;
      g.price ??= 900;
    }
  const notes = outfits.length
    ? Array.from({ length: 18 }, (_, i) => {
        const look = outfits[i % outfits.length],
          d = new Date();
        d.setDate(d.getDate() - i * 2);
        return {
          _id: id(),
          updatedAt: now(),
          kind: "wear",
          name: look.name,
          payload: {
            date: new Date(+d - d.getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 10),
            garments: look.items.map((x) => x.garment),
            outfits: [look._id],
            wornStyle: style,
          },
        };
      })
    : [];
  db = {
    garments,
    outfits,
    notes,
    plans: [],
    preferences: {
      pins: looks.map((e) => ({ name: e.name, board: "My inspiration" })),
    },
  };
  return {
    id: "demo",
    style,
    name: "Muse",
    email: "Sample wardrobe · changes reset on exit",
  };
}
export const copy = () => db;
export function restore(data) {
  db = data;
  return {
    id: "demo",
    offline: true,
    name: "Offline",
    style: "Personal",
    email: "Private copy · save file before leaving",
  };
}
export function simulate(path, method, body) {
  const [key, k] = path.split("?")[0].split("/");
  if (key === "preferences") {
    if (method === "GET") return { ...db.preferences };
    db.preferences[body.key] = body.value;
    return;
  }
  if (key === "analytics") {
    const groups = new Map();
    for (const { kind, payload: p } of db.notes)
      if (kind === "wear") {
        const month = p.date.slice(0, 7),
          r = groups.get(month) || { month, days: new Set(), looks: 0 };
        r.days.add(p.date);
        r.looks++;
        groups.set(month, r);
      }
    return [...groups.values()]
      .map((r) => ({ ...r, days: r.days.size }))
      .sort((a, b) => b.month.localeCompare(a.month));
  }
  const rows = db[key];
  if (!Array.isArray(rows)) throw Error("Unavailable in demo");
  if (method === "GET")
    return path.includes("?") ? { rows: [...rows], after: null } : [...rows];
  if (method === "DELETE") {
    db[key] = rows.filter((r) => r._id !== k);
    return;
  }
  const r = {
    ...rows.find((r) => r._id === k),
    ...body,
    _id: k || id(),
    updatedAt: now(),
  };
  if (body.image) r.asset = body.image;
  db[key] = [r, ...rows.filter((x) => x._id !== k)];
  return r;
}

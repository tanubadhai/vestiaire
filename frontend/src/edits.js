import looks from "./publicLooks.json" with { type: "json" };
export const edits = Object.entries(looks).map(([name, row]) => ({
  name,
  ...row,
}));
export const directions = [
  {
    style: "Korean Minimalism",
    detail: "Soft layers & clean lines",
    id: "900000444",
    shade: "#d4c8b7",
  },
  {
    style: "Copenhagen Chic",
    detail: "Colour & stripes",
    id: "900000442",
    shade: "#e7c8cf",
  },
  {
    style: "Office Siren",
    detail: "Ribbon & tailoring",
    id: "900000436",
    shade: "#c1c5cd",
  },
  {
    style: "Dark Academia",
    detail: "Tweed & plaid",
    id: "145798248",
    shade: "#d7c6b6",
  },
  {
    style: "Y2K",
    detail: "Baby tees & denim",
    id: "150417053",
    shade: "#efc3d7",
  },
  {
    style: "Baddie",
    detail: "Crops & cargos",
    id: "141600638",
    shade: "#cebfd6",
  },
  {
    style: "Soft Girl",
    detail: "Pastels & petals",
    id: "162383897",
    shade: "#f5e3b9",
  },
  {
    style: "Modern Indo-Western",
    detail: "Drapes & bangles",
    id: "105946044",
    shade: "#bfd5c8",
  },
  {
    style: "Old Money",
    detail: "Polo knits & tailoring",
    id: "66134825",
    shade: "#dfdeca",
  },
  {
    style: "Clean Girl",
    detail: "Clean lines & neutrals",
    id: "170339447",
    shade: "#ede0ce",
  },
  {
    style: "Coquette",
    detail: "Bows, lace & pleats",
    id: "194295106",
    shade: "#f1d4d9",
  },
  {
    style: "Streetwear",
    detail: "Sport & denim",
    id: "184383785",
    shade: "#d4dfea",
  },
];

export function stats(garments, outfits) {
  const distribution = (key) =>
    Object.entries(
      garments.reduce((map, g) => {
        map[g[key]] = (map[g[key]] || 0) + 1;
        return map;
      }, Object.create(null)),
    ).sort((a, b) => b[1] - a[1]);
  const ranked = garments
    .map((g) => [
      g,
      outfits.filter((o) => o.items.some((i) => i.garment === g._id)).length,
    ])
    .sort((a, b) => b[1] - a[1]);
  return {
    colour: distribution("colour"),
    category: distribution("category"),
    ranked,
  };
}

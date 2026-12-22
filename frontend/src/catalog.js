import collection from "./publicCollection.json" with { type: "json" };
export const categories = [
  "Tops",
  "Bottoms",
  "Skirts",
  "Dresses",
  "Outerwear",
  "Indian wear",
  "Shoes",
  "Bags",
  "Jewellery",
  "Accessories",
];
export const records = new Map(
  collection.map((o) => ["/retail/" + o.id + ".webp", o]),
);
export const catalog = Array.from(records, ([asset, o], i) => {
  const { category, colour, type: subcategory } = o;
  const name = colour + " " + subcategory;
  const season = /Boots|Knit|Coat|Sweater|Beanie|Scarf|Turtleneck/.test(name)
    ? "Winter"
    : /Mini|Shorts|Cami|Crop|Tank|Slides|Sandal|Sundress|Maxi|Shades/.test(name)
      ? "Summer"
      : /Denim|Jacket|Blazer|Jeans/.test(name)
        ? "Autumn"
        : "Spring";
  const aesthetic = /Plaid|Vintage|Flared|Gingham|Retro/.test(name)
    ? "Vintage"
    : /Denim|Ripped|Trainer|Combat|Bomber|Tee|Varsity|Moto|Distressed|Cap|Sneaker/.test(
          name,
        )
      ? "Streetwear"
      : /Blazer|Tailored|Trench|Oxford|Loafer|Pleat/.test(name)
        ? "Quiet Luxury"
        : /Rose|Blush|Floral|Lace|Pink|Ballet/.test(name)
          ? "Romantic"
          : /Gold|Silver|Satin|Sequin|Heel|Patent|Earring/.test(name)
            ? "Glamour"
            : /Rust|Tan|Camel|Sage|Olive|Maxi/.test(name)
              ? "Bohemian"
              : /Black|Grey|Navy/.test(name)
                ? "Minimalist"
                : "Colour Pop";
  const occasion =
    aesthetic === "Quiet Luxury"
      ? "Work"
      : aesthetic === "Glamour" || category === "Dresses"
        ? "Dinner"
        : aesthetic === "Streetwear"
          ? "College"
          : "Weekend";
  return {
    asset,
    brand: o.brand,
    name,
    category,
    subcategory,
    colour,
    season,
    aesthetic: o.aesthetic ?? aesthetic,
    occasion,
    favorite: [0, 2, 6].includes(i),
  };
});

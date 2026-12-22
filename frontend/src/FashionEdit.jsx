import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Grid3X3,
  ArrowUpRight,
  Bookmark,
} from "lucide-react";
import { CollectionPhoto } from "./CollectionPhoto";
import { diverseLooks, themeScore } from "./themes";
import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { edits, directions } from "./edits";
import { piecesFor } from "./styling";
import { layout } from "./stylist";
import { useData } from "./workspace";
import { Board } from "./Studio";
export function availableEdits(garments) {
  return [...edits]
    .sort(
      (a, b) =>
        Number(directions.some((d) => d.style === b.style)) -
        Number(directions.some((d) => d.style === a.style)),
    )
    .flatMap((edit) => {
      const pieces = piecesFor(edit, garments);
      const fit = pieces && themeScore(pieces, edit.style);
      if (!fit) return [];
      return [
        {
          ...edit,
          fit,
          clothing: pieces
            .slice(0, 4)
            .filter(Boolean)
            .map((g) => g.asset),
          items: layout(pieces),
          brands: [
            ...new Set(
              pieces
                .filter(Boolean)
                .map((g) => g.brand)
                .filter(Boolean),
            ),
          ],
        },
      ];
    });
}
export const editUrl = (look) =>
  "/dress?edit=" +
  encodeURIComponent(look.name) +
  (directions.some((d) => d.style === look.style)
    ? "&direction=" + encodeURIComponent(look.style)
    : "");
export function EditGrid({ looks, gallery = false }) {
  const { preferences, remember } = useData();
  const pins = preferences.pins || [];
  function toggle(name) {
    const marked = (p) => p.name === name && p.board === "My inspiration";
    remember(
      "pins",
      pins.some(marked)
        ? pins.filter((p) => !marked(p))
        : [...pins, { name, board: "My inspiration" }],
    );
  }
  return (
    <div className="editGrid">
      {looks.map((o) => {
        const marked = pins.some(
          (p) => p.name === o.name && p.board === "My inspiration",
        );
        return (
          <div className="lookFrame" key={o.name}>
            <Link className="story" to={editUrl(o)}>
              <Board items={o.items} background="Paper" />
              <div>
                <small>
                  {o.style} · {o.occasion}
                </small>
                <h2>
                  {o.name}{" "}
                  {gallery && <ArrowUpRight aria-hidden="true" size={19} />}
                </h2>
                <p>{o.tip}</p>
                {o.brands.length > 0 && (
                  <small>Featuring {o.brands.join(" · ")}</small>
                )}
              </div>
            </Link>
            {gallery && (
              <button
                className="instantPin"
                aria-label={(marked ? "Unpin " : "Pin ") + o.name}
                title={
                  marked
                    ? "Remove from My inspiration"
                    : "Save to My inspiration"
                }
                aria-pressed={marked}
                onClick={() => toggle(o.name)}
              >
                <Bookmark size={18} fill={marked ? "currentColor" : "none"} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
export default function Edits() {
  const { garments } = useData();
  const looks = React.useMemo(() => availableEdits(garments), [garments]);
  const [params, setParams] = useSearchParams();
  const style = params.get("style") || "",
    brand = params.get("brand") || "",
    occasion = params.get("occasion") || "";
  const update = (key) => (value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const choose = update("style"),
    house = update("brand"),
    plan = update("occasion");
  const matches = looks.filter(
    (o) =>
      (!style || o.style === style) &&
      (!brand || o.brands.includes(brand)) &&
      (!occasion || o.occasion === occasion),
  );
  const filtered = style ? diverseLooks(matches) : matches;
  const compact = params.get("view") === "compact";
  const reset = () =>
    setParams(compact ? { view: "compact" } : {}, { replace: true });
  const scrollByPage = (sign) =>
    strip.current?.scrollBy({ left: sign * strip.current.clientWidth * 0.8 });
  const strip = React.useRef(null);
  React.useEffect(() => {
    const active = strip.current?.querySelector('[aria-pressed="true"]');
    if (active) {
      const rail = strip.current;
      rail.scrollLeft =
        active.offsetLeft - (rail.clientWidth - active.offsetWidth) / 2;
    }
  }, [style]);
  return (
    <section className={"editPage" + (compact ? " compactEdit" : "")}>
      <div className="editHead">
        <div>
          <span className="eyebrow">Vestiaire &nbsp; / &nbsp; Collection</span>
          <h1>
            The <i>style edit</i>
          </h1>
        </div>
        <div className="editLinks">
          <Link
            to={
              style
                ? "/wardrobe?theme=" + encodeURIComponent(style)
                : "/wardrobe"
            }
          >
            {style ? "Matching pieces" : "Wardrobe"} <ArrowUpRight size={16} />
          </Link>
          <Link className="primary" to="/discover">
            For you <ArrowUpRight size={17} />
          </Link>
        </div>
      </div>
      <div className="browseStrip">
        <button aria-label="Previous styles" onClick={() => scrollByPage(-1)}>
          <ChevronLeft size={18} />
        </button>
        <section
          ref={strip}
          className="fashionDirections"
          aria-label="Featured styles"
        >
          {directions.map((d) => (
            <button
              type="button"
              aria-label={d.style}
              aria-pressed={d.style === style}
              key={d.style}
              style={{ "--shade": d.shade }}
              title={d.detail}
              onClick={() => choose(style === d.style ? "" : d.style)}
            >
              <span>{d.style.replace("Indo-Western", "Indo‑Western")}</span>
              <CollectionPhoto alt="" src={"/retail/" + d.id + ".webp"} />
            </button>
          ))}
        </section>
        <button aria-label="More styles" onClick={() => scrollByPage(1)}>
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="editBar">
        <div className="filters editFilters">
          {[
            ["directions", style, choose, looks.map((o) => o.style)],
            ["brands", brand, house, looks.flatMap((o) => o.brands)],
            ["occasions", occasion, plan, looks.map((o) => o.occasion)],
          ].map(([label, v, set, values]) => (
            <select
              key={label}
              aria-label={label}
              value={v}
              onChange={(e) => set(e.target.value)}
            >
              <option value="">
                All {label === "directions" ? "styles" : label}
              </option>
              {[...new Set(values)].sort().map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          ))}
          {(style || brand || occasion) && (
            <button className="clearEdit" onClick={reset}>
              Reset
            </button>
          )}
        </div>
        <div className="viewSwitch">
          <span role="status">
            {filtered.length} {filtered.length === 1 ? "look" : "looks"}
          </span>
          <button
            aria-label="Detailed view"
            aria-pressed={!compact}
            onClick={() => update("view")("")}
          >
            <LayoutGrid size={18} />
          </button>
          <button
            aria-label="Compact view"
            aria-pressed={compact}
            onClick={() => update("view")("compact")}
          >
            <Grid3X3 size={19} />
          </button>
        </div>
      </div>
      {filtered.length ? (
        <EditGrid gallery looks={filtered} />
      ) : (
        <p>
          No complete looks here. Try another filter or check availability in
          Wardrobe.{" "}
          <button className="outline" onClick={reset}>
            Clear filters
          </button>
        </p>
      )}
      <details className="references">
        <summary>Styling references</summary>
        <p>These original combinations draw on the following references.</p>
        {[
          [
            "Who What Wear · Dark Academia",
            "https://www.whowhatwear.com/dark-academia-fashion",
          ],
          ["Vogue · Y2K", "https://www.vogue.com/article/y2k-fashion"],
          [
            "Vogue India · Festive styling",
            "https://www.vogue.in/story/5-tips-you-need-to-note-before-you-plan-your-outfits-for-an-intimate-diwali-celebration",
          ],
          [
            "The Trend Spotter · Soft Girl",
            "https://www.thetrendspotter.net/cute-soft-girl-outfits/",
          ],
          [
            "The Trend Spotter · Baddie",
            "https://www.thetrendspotter.net/baddie-outfits/",
          ],
          [
            "Who What Wear · Old Money",
            "https://www.whowhatwear.com/old-money-fashion-aesthetic",
          ],
          [
            "Pinterest · Summer trend report",
            "https://newsroom.pinterest.com/en-SG/news/summer-trend-report-2026/",
          ],
          [
            "Pinterest · Bows and retro styling",
            "https://newsroom.pinterest.com/en-gb/news/pinterest-predicts-2024/",
          ],
          [
            "Dior · Pleats and tailoring",
            "https://www.dior.com/en_gb/fashion/products/841J50A8810_X9000",
          ],
          [
            "Versace · Black mini and metal accents",
            "https://www.versace.com/us/en/women/clothing/dresses/chenille-flared-mini-dress-black/1021935-1A15704_AA2_46_1B000__.html",
          ],
        ].map(([name, url]) => (
          <a href={url} key={url} target="_blank" rel="noreferrer">
            {name} ↗
          </a>
        ))}
      </details>
    </section>
  );
}

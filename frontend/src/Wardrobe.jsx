import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Plus,
  SlidersHorizontal,
  LayoutGrid,
  Grid3x3,
  Search,
  Upload,
  ArrowUpRight,
} from "lucide-react";
import { Icon, HeartButton, Modal, Fields, Filter } from "./ui";
import { useData, src } from "./workspace";
const categories = [
  "Tops",
  "Bottoms",
  "Outerwear",
  "Dresses",
  "Shoes",
  "Accessories",
];
function Editor({ row, close }) {
  const { save } = useData();
  const [image, set] = useState(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    set(undefined);
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5242880
    ) {
      e.target.value = "";
      return warn("Use a JPEG, PNG or WebP up to 5 MB.");
    }
    const reader = new FileReader();
    wait(true);
    reader.onload = () => {
      set(reader.result);
      warn("");
    };
    reader.onloadend = () => wait(false);
    reader.onerror = () => warn("Cannot read this file.");
    reader.readAsDataURL(file);
  }
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    wait(true);
    try {
      await save("garments", row._id, {
        ...data,
        price: data.price ? Number(data.price) : undefined,
        image,
      });
      close();
    } catch (e) {
      warn(e.message);
      wait(false);
    }
  }
  return (
    <Modal title={row._id ? "Edit piece" : "Add piece"} close={close}>
      <form onSubmit={submit}>
        <label className="upload">
          {image || row._id ? (
            <img src={image || src(row)} alt="Preview" />
          ) : (
            <Upload />
          )}
          Photo · JPEG, PNG or WebP up to 5 MB
          <input
            required={!row._id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={upload}
          />
        </label>
        <div className="fields">
          <Fields row={row} keys={["name"]} />
          <label>
            Category
            <select name="category" defaultValue={row.category}>
              {categories.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <Fields
            row={row}
            keys={[
              "colour",
              "subcategory",
              "season",
              "occasion",
              "aesthetic",
              "brand",
              "price",
              "notes",
            ]}
          />
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="line">
          {row._id && (
            <button
              disabled={busy}
              type="button"
              onClick={() => {
                if (confirm("Delete " + row.name + "?"))
                  save("garments", row._id, null, "DELETE")
                    .then(close)
                    .catch((e) => warn(e.message));
              }}
            >
              Delete piece
            </button>
          )}
          <button disabled={busy} className="primary">
            Save piece
          </button>
        </div>
      </form>
    </Modal>
  );
}
export default function Wardrobe() {
  const { garments } = useData();
  const [params, setParams] = useSearchParams();
  const [row, edit] = useState(),
    [cat, choose] = useState("All pieces"),
    [dense, grid] = useState(false),
    [filters, toggle] = useState(false),
    [query, search] = useState(""),
    [values, filter] = useState({});
  const fav = params.has("favorites");
  const rows = garments.filter(
    (g) =>
      (!fav || g.favorite) &&
      (cat === "All pieces" || g.category === cat) &&
      Object.entries(values).every(([k, v]) => !v || g[k] === v) &&
      [
        "name",
        "brand",
        "colour",
        "category",
        "subcategory",
        "aesthetic",
        "occasion",
        "season",
      ].some((k) =>
        g[k]
          ?.toLowerCase()
          .includes(params.has("search") ? query.trim().toLowerCase() : ""),
      ),
  );
  return (
    <>
      <div className="heading">
        <h1>
          My <i>Wardrobe</i>
          <sup>{rows.length}</sup>
        </h1>
        <div className="actions">
          <Link className="outline" to="/studio">
            Style a look <ArrowUpRight />
          </Link>
          <button className="primary" onClick={() => edit({})}>
            <Plus /> Add piece
          </button>
        </div>
      </div>
      <div className="bar">
        <div className="tabs">
          {["All pieces", ...categories].map((c) => (
            <button key={c} aria-pressed={cat === c} onClick={() => choose(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="tools">
          <Icon
            label="Search wardrobe"
            aria-pressed={params.has("search")}
            onClick={() => {
              params.has("search")
                ? params.delete("search")
                : params.set("search", "1");
              search("");
              setParams(params);
            }}
          >
            <Search />
          </Icon>
          <button aria-expanded={filters} onClick={() => toggle(!filters)}>
            <SlidersHorizontal /> Filters
            {Object.values(values).filter(Boolean).length
              ? " (" + Object.values(values).filter(Boolean).length + ")"
              : ""}
          </button>
          <span />
          <Icon
            label="Large grid"
            aria-pressed={!dense}
            onClick={() => grid(false)}
          >
            <LayoutGrid />
          </Icon>
          <Icon
            label="Compact grid"
            aria-pressed={dense}
            onClick={() => grid(true)}
          >
            <Grid3x3 />
          </Icon>
        </div>
      </div>
      {(filters ||
        params.has("search") ||
        fav ||
        Object.values(values).some(Boolean)) && (
        <div className="filters">
          {params.has("search") && (
            <input
              autoFocus
              type="search"
              placeholder="Search wardrobe"
              aria-label="Search pieces"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          )}
          {fav && "Favourites"}
          {filters &&
            ["colour", "season", "occasion", "aesthetic"].map((k) => (
              <Filter
                key={k}
                rows={garments}
                field={k}
                value={values[k] || ""}
                change={(v) => filter({ ...values, [k]: v })}
              />
            ))}
          <button
            onClick={() => {
              filter({});
              setParams({});
              search("");
              choose("All pieces");
              toggle(false);
            }}
          >
            Clear all
          </button>
        </div>
      )}
      <div className={"gallery " + (dense ? "dense" : "")}>
        {rows.map((g) => (
          <article key={g._id}>
            <button className="piece" onClick={() => edit(g)}>
              <span className="photo">
                <img src={src(g)} alt="" />
              </span>
              <strong>{g.name}</strong>
              <small>
                {g.category} · {g.colour}
              </small>
            </button>
            <HeartButton row={g} kind="garments" />
          </article>
        ))}
      </div>
      {!rows.length && (
        <h2 className="empty">
          {garments.length
            ? "No pieces match this selection."
            : "Start with a piece you love."}
        </h2>
      )}
      {row && <Editor row={row} close={() => edit()} />}
    </>
  );
}

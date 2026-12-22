import { CollectionPhoto } from "./CollectionPhoto";
import { themes, byTheme, feature } from "./themes";
import { preview, cutout, colours } from "./media";
import { useNotes } from "./workspace";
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
import { categories, records } from "./catalog";
function Bulk({ close }) {
  const { save } = useData();
  const [files, list] = useState([]),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  return (
    <Modal title="Batch upload" close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          const data = Object.fromEntries(new FormData(e.currentTarget));
          try {
            for (const file of files) {
              const image = await preview(file);
              await save("garments", null, {
                ...data,
                image,
                name:
                  file.name.replace(/\.[^.]*$/, "").slice(0, 100) ||
                  "New piece",
              });
              list((a) => a.slice(1));
            }
            close();
          } catch (err) {
            warn(err.message);
            wait(false);
          }
        }}
      >
        <p>
          Group up to 12 similar pieces. File names become editable titles.
          Saved pieces disappear from the queue.
        </p>
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => list([...e.target.files])}
        />
        <label>
          Category
          <select name="category">
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <Fields row={{}} keys={["colour", "folder"]} />
        {files.map((f, i) => (
          <p key={i}>{f.name}</p>
        ))}
        {error && <p role="alert">{error}</p>}
        <button
          className="primary"
          disabled={busy || !files.length || files.length > 12}
        >
          Import pieces
        </button>
      </form>
    </Modal>
  );
}
function complement(hex) {
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16));
  const total = Math.max(...channels) + Math.min(...channels);
  return (
    "#" +
    channels.map((n) => (total - n).toString(16).padStart(2, "0")).join("")
  );
}
function Swatches({ tags }) {
  return (
    <div className="filters">
      {tags.map((k) => (
        <span key={k} style={{ borderTop: "32px solid " + k, paddingTop: 4 }}>
          {k}
        </span>
      ))}
    </div>
  );
}
function Editor({ row, close }) {
  const { save } = useData();
  const [image, set] = useState(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [original, undo] = useState(),
    [tags, sample] = useState([]),
    [saved, status] = useState(false);
  const { write } = useNotes("palette");
  function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    set(undefined);
    undo(null);
    sample([]);
    status(false);
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5242880
    ) {
      e.target.value = "";
      return warn("Use a JPEG, PNG or WebP up to 5 MB.");
    }
    wait(true);
    preview(file)
      .then((url) => {
        set(url);
        warn("");
      })
      .catch(() => warn("Cannot read this file."))
      .finally(() => wait(false));
  }
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    wait(true);
    try {
      await save("garments", row._id, {
        ...data,
        owned: data.owned === "on",
        weight: data.weight ? Number(data.weight) : undefined,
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
      {records.has(row.asset) && !image && (
        <Source record={records.get(row.asset)} />
      )}
      {row._id && (!row.state || row.state === "Ready") && (
        <Link to={"/dress?pin=" + row._id}>Style this piece →</Link>
      )}
      <form onSubmit={submit}>
        <label className="ownedChoice">
          <input
            type="checkbox"
            name="owned"
            defaultChecked={row.owned ?? !row.asset}
          />
          I own this piece
        </label>
        <label className="upload">
          {image || row._id ? (
            <CollectionPhoto src={image || src(row)} alt="Preview" />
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
        {(image || row._id) && (
          <>
            <div className="filters">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  try {
                    const t = await colours(image || src(row));
                    if (t.length) {
                      sample(t);
                      status(false);
                    } else warn("No visible colour.");
                  } catch {
                    warn("Cannot sample this photo.");
                  }
                }}
              >
                Extract colours
              </button>
              {image && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    sample([]);
                    if (original) {
                      set(original);
                      undo(null);
                      return;
                    }
                    wait(true);
                    try {
                      const result = await cutout(image);
                      undo(image);
                      set(result);
                    } catch {
                      warn("Cannot process photo.");
                    } finally {
                      wait(false);
                    }
                  }}
                >
                  {original ? "Restore photo" : "Remove light background"}
                </button>
              )}
            </div>
            {tags.length > 0 && (
              <>
                <Swatches tags={tags} />
                <p>Complement to the first colour</p>
                <Swatches tags={[complement(tags[0])]} />
                <button
                  type="button"
                  disabled={saved}
                  onClick={async () =>
                    status(
                      !!(await write(row.name || "Photo palette", { tags })),
                    )
                  }
                >
                  {saved ? "Palette saved" : "Save palette"}
                </button>
              </>
            )}
          </>
        )}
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
              "folder",
              "weight",
              "purchased",
              "notes",
            ]}
          />
          <label>
            Availability
            <select name="state" defaultValue={row.state || "Ready"}>
              {["Ready", "Laundry", "Repair", "Donate", "Resell"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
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
  const { garments, preferences, remember } = useData();
  const [params, setParams] = useSearchParams();
  const [row, edit] = useState(),
    [cat, choose] = useState("All pieces"),
    [dense, grid] = useState(false),
    [filters, toggle] = useState(false),
    [query, search] = useState(""),
    [values, filter] = useState({});
  const [bulk, open] = useState(false);
  const recent = preferences.recent || [];
  const { rows: palettes, remove } = useNotes("palette");
  function view(g) {
    const ids = [g._id, ...recent.filter((k) => k !== g._id)].slice(0, 10);
    remember("recent", ids);
    edit(g);
  }
  const fav = params.has("favorites");
  const designer = params.has("designer");
  const theme = params.get("theme") || "";
  const rows = byTheme(
    [...garments].sort(
      (a, b) =>
        Number(!b.asset) - Number(!a.asset) ||
        Number(!!b.brand) - Number(!!a.brand) ||
        Number(["Dior", "Versace"].includes(b.brand)) -
          Number(["Dior", "Versace"].includes(a.brand)),
    ),
    theme,
  ).filter(
    (g) =>
      (!fav || g.favorite) &&
      (!designer || g.brand) &&
      (cat === "All pieces" || g.category === cat) &&
      Object.entries(values).every(
        ([k, v]) =>
          !v ||
          (k === "aesthetic" && themes.includes(v)
            ? !!feature(g, v)
            : (k === "state" ? g.state || "Ready" : g[k]) === v),
      ) &&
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
          <Link
            to={{
              search: new URLSearchParams([
                ...Array.from(params).filter(([k]) => k !== "designer"),
                ...(designer ? [] : [["designer", "1"]]),
              ]).toString(),
            }}
          >
            {designer ? "All brands" : "Designer edit"}
          </Link>
          <button onClick={() => open(true)}>Batch upload</button>
          <Link className="outline" to="/studio">
            Style a look <ArrowUpRight />
          </Link>
          <button className="primary" onClick={() => edit({})}>
            <Plus /> Add piece
          </button>
        </div>
      </div>
      {bulk && <Bulk close={() => open(false)} />}
      {(recent.length > 0 || palettes.length > 0) && (
        <details>
          <summary>Recently viewed & saved palettes</summary>
          <div className="rail">
            {recent
              .map((k) => garments.find((g) => g._id === k))
              .filter(Boolean)
              .map((g) => (
                <button className="stack" key={g._id} onClick={() => view(g)}>
                  <CollectionPhoto src={src(g)} alt="" />
                  {g.name}
                </button>
              ))}
          </div>
          {palettes.map((r) => (
            <div className="line" key={r._id}>
              {r.name}
              <Swatches tags={r.payload.tags} />
              <button onClick={() => remove(r._id)}>Remove palette</button>
            </div>
          ))}
        </details>
      )}
      <div className="themeTools">
        <label>
          Style direction
          <select
            aria-label="Wardrobe theme"
            value={theme}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              if (e.target.value) next.set("theme", e.target.value);
              else next.delete("theme");
              setParams(next, { replace: true });
              choose("All pieces");
              filter({});
            }}
          >
            <option value="">All directions</option>
            {themes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <Link
          to={theme ? "/edits?style=" + encodeURIComponent(theme) : "/edits"}
        >
          {theme ? "See " + theme + " outfits" : "Explore outfits"}{" "}
          <ArrowUpRight />
        </Link>
      </div>
      <div className="bar">
        <div className="tabs">
          {[
            "All pieces",
            ...categories.filter(
              (c) =>
                c !== "Indian wear" || garments.some((g) => g.category === c),
            ),
          ].map((c) => (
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
            [
              "colour",
              "season",
              "occasion",
              "aesthetic",
              "brand",
              "subcategory",
              "folder",
              "state",
            ].map((k) => (
              <Filter
                key={k}
                rows={garments.map((g) => ({ state: "Ready", ...g }))}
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
            <button className="piece" onClick={() => view(g)}>
              <span className="photo">
                <CollectionPhoto loading="lazy" src={src(g)} alt="" />
              </span>
              {g.brand && <small className="house">{g.brand}</small>}
              <strong>{g.name}</strong>
              <small>
                {theme ? feature(g, theme).label : g.category} · {g.colour}{" "}
                {g.state && g.state !== "Ready" && " / " + g.state}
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
function Source({ record: o }) {
  if (o.publicPhoto)
    return (
      <div className="provenance">
        <strong>
          {[o.brand, o.colour, o.type].filter(Boolean).join(" · ")}
        </strong>
        <a
          href={"/photo-credits.html#p" + o.id}
          target="_blank"
          rel="noreferrer"
        >
          Photographer, source and licence ↗
        </a>
      </div>
    );
  return (
    <div className="provenance">
      <strong>
        {o.brand && o.brand + " · "}
        {o.type} · {o.colour}
      </strong>
      {o.brand && <small>Brand as listed in the archive</small>}
      <small>Polyvore Outfits · Product {o.id}</small>
      <a
        href="https://huggingface.co/datasets/Stylique/Polyvore/blob/main/README"
        target="_blank"
        rel="noreferrer"
      >
        Educational photo collection ↗
      </a>
    </div>
  );
}

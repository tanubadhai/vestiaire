import { CollectionPhoto } from "./CollectionPhoto";
import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { src, useData, useNotes } from "./workspace";
import { slot, slots, layout } from "./stylist";
import { Board } from "./Studio";

export function Picker({ rows, ids, set, limit = 500 }) {
  const [q, filter] = useState("");
  return (
    <>
      <input
        type="search"
        placeholder="Find by name"
        aria-label="Find by name"
        value={q}
        onChange={(e) => filter(e.target.value)}
      />
      <div className="rail picker">
        {rows
          .filter((o) => o.name.toLowerCase().includes(q.toLowerCase()))
          .map((o) => {
            const i = ids.indexOf(o._id);
            return (
              <button
                key={o._id}
                className="stack"
                disabled={i < 0 && ids.length >= limit}
                aria-pressed={i >= 0}
                onClick={() =>
                  set(i < 0 ? [...ids, o._id] : ids.filter((k) => k !== o._id))
                }
              >
                {o.items ? (
                  <Board background={o.background} items={o.items} />
                ) : (
                  <CollectionPhoto alt="" loading="lazy" src={src(o)} />
                )}
                {i >= 0 ? i + 1 + " · " : ""}
                {o.name}
              </button>
            );
          })}
      </div>
      <p>{ids.length} selected</p>
    </>
  );
}
export function Issues() {
  const { outfits } = useData(),
    { rows, write, remove } = useNotes("issue");
  const [ids, set] = useState([]),
    [name, title] = useState(""),
    [text, note] = useState(""),
    [background, colour] = useState("#772839"),
    [issue, read] = useState(null),
    [index, page] = useState(0);
  function open(r) {
    page(0);
    read(r);
  }
  if (issue) {
    const pages = issue.payload.outfits
      .map((k) => outfits.find((o) => o._id === k))
      .filter(Boolean);
    return (
      <div className="reader">
        <div className="filters">
          <button onClick={() => read(null)}>Close</button>
          <button disabled={!index} onClick={() => page(index - 1)}>
            Previous
          </button>
          {index + 1} / {pages.length + 1}
          <button
            disabled={index === pages.length}
            onClick={() => page(index + 1)}
          >
            Next
          </button>
          <button onClick={() => window.print()}>Print / Save PDF</button>
        </div>
        {[null, ...pages].map((o, i) => (
          <article
            className={"folio " + (index === i ? "visible" : "")}
            key={i}
            style={{ backgroundColor: issue.payload.background }}
          >
            <div>
              <small>Vestiaire / {String(i).padStart(2, "0")}</small>
              <h1>{o?.name || issue.name}</h1>
              <p>
                {o
                  ? [o.occasion, o.aesthetic].filter(Boolean).join(" · ")
                  : issue.payload.text}
              </p>
              <p>{o?.notes}</p>
            </div>
            {pages.length > 0 && (
              <Board
                items={(o || pages[0]).items}
                background={o?.background || "Paper"}
              />
            )}
          </article>
        ))}
      </div>
    );
  }
  return (
    <>
      <div className="heading">
        <h1>
          The <i>magazine</i>
        </h1>
      </div>
      <div className="duo">
        <div>
          <h2>Make an issue</h2>
          <label>
            Title
            <input
              maxLength={100}
              value={name}
              onChange={(e) => title(e.target.value)}
            />
          </label>
          <label>
            Editor's letter
            <textarea
              maxLength={600}
              value={text}
              onChange={(e) => note(e.target.value)}
            />
          </label>
          <label>
            Cover ink
            <input
              type="color"
              value={background}
              onChange={(e) => colour(e.target.value)}
            />
          </label>
          <p>
            Pick looks in page order. Each page follows edits in your Lookbook.
          </p>
          <Picker rows={outfits} ids={ids} set={set} />
          <button
            className="primary"
            disabled={!ids.length || !name.trim()}
            onClick={async () => {
              const r = await write(name, { text, background, outfits: ids });
              if (r) {
                open(r);
                set([]);
                title("");
                note("");
              }
            }}
          >
            Create issue
          </button>
        </div>
        <div>
          <h2>Private library</h2>
          {!rows.length && <p>Your first issue will appear here.</p>}
          {rows.map((r) => (
            <div className="line" key={r._id}>
              <button onClick={() => open(r)}>{r.name} · Read</button>
              <button onClick={() => remove(r._id)}>Remove</button>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
export function Mirror() {
  const { garments, outfits } = useData(),
    draft = useLocation().state?.draft;
  function arrange(o) {
    const a = slots.map(() => null);
    for (const i of o?.items || []) {
      const g = garments.find((g) => g._id === i.garment);
      if (g) a[slot(g)] = g;
    }
    return a;
  }
  const [pieces, set] = useState(() => arrange(draft || outfits[0])),
    [flat, flip] = useState(false);
  return (
    <>
      <div className="heading">
        <h1>
          Dressing <i>room</i>
        </h1>
        <button className="outline" onClick={() => flip(!flat)}>
          {flat ? "Photo grid" : "Flat lay"}
        </button>
      </div>
      <section className="duo">
        <div className="mirror">
          {flat ? (
            <Board items={layout(pieces)} />
          ) : (
            <div className="contactGrid">
              {pieces.filter(Boolean).map((g) => (
                <figure className="turn" key={g._id}>
                  <CollectionPhoto src={src(g)} alt={g.name} />
                  <figcaption>{g.name}</figcaption>
                </figure>
              ))}
              {!pieces.some(Boolean) && (
                <p>Choose pieces to see them together.</p>
              )}
            </div>
          )}
        </div>
        <div>
          <p>
            Compare actual garment photos side by side, or switch to a flat lay.
            Select one piece per category.
          </p>
          <label>
            Load a look
            <select
              value=""
              onChange={(e) =>
                set(arrange(outfits.find((o) => o._id === e.target.value)))
              }
            >
              <option value="">Select look</option>
              {outfits.map((o) => (
                <option key={o._id} value={o._id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          <div className="fields">
            {slots.map((s, i) => (
              <label key={s}>
                {s}
                <select
                  value={pieces[i]?._id || ""}
                  onChange={(e) => {
                    const a = [...pieces];
                    a[i] = garments.find((g) => g._id === e.target.value);
                    if (a[i] && i < 2) a[2] = null;
                    if (a[i] && i === 2) a[0] = a[1] = null;
                    set(a);
                  }}
                >
                  <option value="">None</option>
                  {garments
                    .filter((g) => slot(g) === i)
                    .map((g) => (
                      <option key={g._id} value={g._id}>
                        {g.name}
                      </option>
                    ))}
                </select>
              </label>
            ))}
          </div>
          <Link
            className="primary"
            to="/studio"
            state={{ draft: { items: layout(pieces) } }}
          >
            Compose in Studio
          </Link>
        </div>
      </section>
    </>
  );
}

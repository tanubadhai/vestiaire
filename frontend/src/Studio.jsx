import { CollectionPhoto } from "./CollectionPhoto";
import { papers, paper, preview, layerImage, download } from "./media";
import { useLocation } from "react-router-dom";
import { fitScore } from "./lab";
import React, { useState } from "react";
import { useDrag } from "@use-gesture/react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  Undo2,
  Trash2,
  ArrowDown,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  BringToFront,
  SendToBack,
} from "lucide-react";
import { useData, src, useNotes } from "./workspace";
import { Fields, Icon } from "./ui";
const clamp = (n) => Math.max(0, Math.min(100, n));
function Layer({ item, g, index, studio }) {
  const { x, y, size, angle } = item;
  const bind = useDrag(
    ({ first, last, movement: [dx, dy], event, tap }) => {
      const el = event.currentTarget;
      if (first) studio.select(index);
      if (!last) {
        el.style.translate = dx + "px " + dy + "px";
        return;
      }
      el.style.translate = "";
      if (!tap) {
        const unit = el.parentElement.clientWidth / 100;
        studio.update(index, {
          x: clamp(x + dx / unit),
          y: clamp(y + dy / unit),
        });
      }
    },
    { filterTaps: true, pointer: { keys: false } },
  );
  if (!g) return <span>Missing piece</span>;
  const style = {
    left: x + "%",
    top: y + "%",
    width: size + "%",
    transform: "translate(-50%,-50%) rotate(" + angle + "deg)",
  };
  const img = (
    <CollectionPhoto draggable="false" src={g.url || src(g)} alt={g.name} />
  );
  return studio ? (
    <button
      type="button"
      className="layer"
      style={style}
      {...bind()}
      aria-pressed={studio.index === index}
      onClick={() => studio.select(index)}
      onKeyDown={(e) => {
        const step = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        }[e.key];
        if (step) {
          e.preventDefault();
          studio.select(index);
          studio.update(index, {
            x: clamp(x + step[0]),
            y: clamp(y + step[1]),
          });
        }
      }}
    >
      {img}
    </button>
  ) : (
    <span className="layer" style={style}>
      {img}
    </span>
  );
}
export function Board({ items, studio, background }) {
  const { garments } = useData();
  const texture = React.useMemo(
    () =>
      ["Linen", "Marble"].includes(background)
        ? "url(" + paper(background).toDataURL() + ") center/cover"
        : papers[background],
    [background],
  );
  return (
    <div
      style={
        texture
          ? {
              background: texture,
              color: background === "Ink" ? "white" : "#362220",
            }
          : {}
      }
      className="board"
      onDragOver={(e) => studio && e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const r = e.currentTarget.getBoundingClientRect();
        studio?.add(
          e.dataTransfer.getData("text/plain"),
          (100 * (e.clientX - r.left)) / r.width,
          (100 * (e.clientY - r.top)) / r.height,
        );
      }}
    >
      {!items.length && (
        <h2>
          Drop a piece here
          <br />
          <i>or tap one to begin</i>
        </h2>
      )}
      {items.map((i, n) => (
        <Layer
          key={n}
          item={i}
          index={n}
          studio={studio}
          g={
            i.garment
              ? garments.find((g) => g._id === i.garment)
              : {
                  url: layerImage(i, garments),
                  name: i.text || "Collage layer",
                }
          }
        />
      ))}
    </div>
  );
}
export default function Studio() {
  const { id } = useParams(),
    { outfits } = useData();
  const { state, key } = useLocation();
  const look = id ? outfits.find((o) => o._id === id) : state?.draft;
  return id && !look ? (
    <h2>Look unavailable</h2>
  ) : (
    <Composer key={id || key} row={look || {}} />
  );
}
export function Boards() {
  const { rows, remove } = useNotes("board");
  const [id, set] = useState("");
  const row = rows.find((r) => r._id === id);
  return (
    <>
      <div className="filters">
        <button onClick={() => set("new" + Date.now())}>New board</button>
        {rows.map((r) => (
          <button
            aria-pressed={r === row}
            key={r._id}
            onClick={() => set(r._id)}
          >
            {r.name}
          </button>
        ))}
        {row && <button onClick={() => remove(id)}>Delete board</button>}
      </div>
      <Composer
        key={row ? row._id : id + "empty"}
        collage
        pick={set}
        row={row ? { ...row, ...row.payload, items: row.payload.layers } : {}}
      />
    </>
  );
}
function Composer({ row, collage, pick }) {
  const { write } = useNotes("board");
  const [background, bg] = useState(row.background || "Paper"),
    [colour, tint] = useState("#922d47"),
    [text, caption] = useState(""),
    [status, show] = useState("");
  const { preferences, remember } = useData();
  const draftKey = "studio-" + (row._id || "new");
  const [draft, restore] = useState(() =>
    !collage && (row._id || !row.items?.length) ? preferences[draftKey] : null,
  );
  function paste(layer) {
    if (items.length >= 40) return warn("Remove a layer first.");
    commit(
      [...items, { x: 50, y: 50, size: 36, angle: 0, ...layer }],
      items.length,
    );
  }

  const { garments, save } = useData(),
    go = useNavigate();
  const [items, set] = useState(row.items || []),
    [index, select] = useState(0),
    [history, record] = useState([]),
    [query, search] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const fit = fitScore(
    items.map((i) => garments.find((g) => g._id === i.garment)),
  );
  const active = items[index];
  const matches = garments.filter((g) =>
    g.name.toLowerCase().includes(query.toLowerCase()),
  );
  function commit(next, n = index) {
    show("");
    if (!collage) remember(draftKey, next);
    record((h) => [...h.slice(-59), { items, index }]);
    set(next);
    select(n);
  }
  function add(garment, x = 50, y = 50) {
    if (!garments.some((g) => g._id === garment)) return;
    if (items.length >= 40) return warn("A look can hold 40 pieces.");
    if (collage) return paste({ source: garment, x: clamp(x), y: clamp(y) });
    commit(
      [...items, { garment, x: clamp(x), y: clamp(y), size: 42, angle: 0 }],
      items.length,
    );
  }
  function update(n, patch) {
    commit(
      items.map((v, i) => (n === i ? { ...v, ...patch } : v)),
      n,
    );
  }
  const rest = items.filter((_, i) => i !== index);
  async function submit(e) {
    e.preventDefault();
    wait(true);
    try {
      if (collage) {
        const name = new FormData(e.target).get("name");
        const result = await write(
          name,
          { background, layers: items },
          row._id,
        );
        if (result) {
          pick(result._id);
          show("Saved");
        }
        wait(false);
        return;
      }
      await save("outfits", row._id, {
        ...Object.fromEntries(new FormData(e.target)),
        items,
        background,
      });
      remember(draftKey, null);
      go("/lookbook");
    } catch (e) {
      warn(e.message);
      wait(false);
    }
  }
  return (
    <>
      <div className="heading">
        <h1>
          {collage ? (
            <>
              Mood <i>boards</i>
            </>
          ) : (
            <>
              Styling <i>Studio</i>
            </>
          )}
        </h1>
        <div className="actions">
          <button
            disabled={!history.length}
            onClick={() => {
              const old = history.at(-1);
              if (!collage) remember(draftKey, old.items);
              set(old.items);
              select(old.index);
              record(history.slice(0, -1));
            }}
          >
            <Undo2 /> Undo
          </button>
          <button disabled={!items.length} onClick={() => commit([], 0)}>
            Reset
          </button>
        </div>
      </div>
      {draft && (
        <div className="filters">
          Unsaved layout
          <button
            onClick={() => {
              commit(
                draft.filter((i) => garments.some((g) => g._id === i.garment)),
                0,
              );
              restore(null);
            }}
          >
            Recover layout
          </button>
          <button
            onClick={() => {
              remember(draftKey, null);
              restore(null);
            }}
          >
            Discard
          </button>
        </div>
      )}
      <section className="studio">
        <aside>
          <input
            type="search"
            aria-label="Find a piece"
            placeholder="Find a piece"
            onChange={(e) => search(e.target.value)}
          />
          <div className="tray">
            {matches.map((g) => (
              <button
                key={g._id}
                title={g.name}
                onClick={() => add(g._id)}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", g._id)}
              >
                <CollectionPhoto draggable="false" src={src(g)} alt={g.name} />
              </button>
            ))}
          </div>
          {!!garments.length && !matches.length && <p>No matching pieces.</p>}
          {!garments.length && (
            <Link to="/wardrobe">Add pieces in Wardrobe</Link>
          )}
        </aside>
        <div>
          <Board
            background={background}
            items={items}
            studio={{ index, select, update, add }}
          />
          {!collage && fit && (
            <p className="fitNote" aria-live="polite">
              Styling guide · {fit.score}/100 for {fit.context || "everyday"} ·{" "}
              {fit.weak
                ? "Try swapping " + fit.weak
                : "Colour and silhouette work together"}
            </p>
          )}
          {active && (
            <>
              <div className="controls">
                <select
                  aria-label="Layer"
                  value={index}
                  onChange={(e) => select(+e.target.value)}
                >
                  {items.map((v, i) => (
                    <option key={i} value={i}>
                      {i + 1}.{" "}
                      {garments.find((g) => g._id === (v.garment || v.source))
                        ?.name ||
                        v.text ||
                        (v.source ? "Photo" : "Colour")}
                    </option>
                  ))}
                </select>
                {[
                  ["Left", ArrowLeft, -1, 0],
                  ["Right", ArrowRight, 1, 0],
                  ["Up", ArrowUp, 0, -1],
                  ["Down", ArrowDown, 0, 1],
                ].map(([label, I, dx, dy]) => (
                  <Icon
                    key={label}
                    label={label}
                    onClick={() =>
                      update(index, {
                        x: clamp(active.x + dx * 2),
                        y: clamp(active.y + dy * 2),
                      })
                    }
                  >
                    <I />
                  </Icon>
                ))}
                <Icon
                  label="Send to back"
                  disabled={!index}
                  onClick={() => commit([active, ...rest], 0)}
                >
                  <SendToBack />
                </Icon>
                <Icon
                  label="Bring to front"
                  disabled={index === rest.length}
                  onClick={() => commit([...rest, active], rest.length)}
                >
                  <BringToFront />
                </Icon>
                <Icon label="Remove layer" onClick={() => commit(rest, 0)}>
                  <Trash2 />
                </Icon>
              </div>
              <div className="fields">
                {["size", "angle"].map((k) => (
                  <label key={k}>
                    {k} {active[k]}
                    {k === "size" ? "%" : "°"}
                    <input
                      type="range"
                      min={k === "size" ? 10 : -180}
                      max={k === "size" ? 100 : 180}
                      value={active[k]}
                      onChange={(e) => update(index, { [k]: +e.target.value })}
                    />
                  </label>
                ))}
              </div>
            </>
          )}
        </div>
        <form onSubmit={submit}>
          <h2>{collage ? "Scrapbook" : "Look details"}</h2>
          <label>
            Background
            <select value={background} onChange={(e) => bg(e.target.value)}>
              {Object.keys(papers).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {collage && (
            <>
              <label>
                Inspiration photo
                <input
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    wait(true);
                    try {
                      paste({ source: await preview(file) });
                    } catch (err) {
                      warn(err.message);
                    } finally {
                      wait(false);
                    }
                  }}
                />
              </label>
              <div className="fields">
                <label>
                  Ink
                  <input
                    type="color"
                    value={colour}
                    onChange={(e) => tint(e.target.value)}
                  />
                </label>
                <label>
                  Caption
                  <input
                    maxLength={45}
                    value={text}
                    onChange={(e) => caption(e.target.value)}
                  />
                </label>
              </div>
              <div className="filters">
                {["Swatch", "Tape", "✦", "♡", "Caption"].map((k) => (
                  <button
                    key={k}
                    type="button"
                    disabled={k === "Caption" && !text}
                    onClick={() =>
                      paste({
                        colour,
                        text: k === "Caption" ? text : k === "Swatch" ? "" : k,
                        size: k === "Swatch" ? 16 : 35,
                      })
                    }
                  >
                    {k}
                  </button>
                ))}
              </div>
            </>
          )}
          <Fields
            row={row}
            keys={
              collage ? ["name"] : ["name", "occasion", "aesthetic", "notes"]
            }
          />
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={!items.length || busy}>
            {collage ? "Save board" : "Save look"}
          </button>
          <button
            type="button"
            disabled={!items.length}
            onClick={() =>
              download(items, garments, background, row.name, warn)
            }
          >
            Export PNG
          </button>
          <p role="status">{status}</p>
        </form>
      </section>
    </>
  );
}

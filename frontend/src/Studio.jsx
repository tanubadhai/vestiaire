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
import { useData, src } from "./workspace";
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
  const img = <img draggable="false" src={src(g)} alt={g.name} />;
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
export function Board({ items, studio }) {
  const { garments } = useData();
  return (
    <div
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
          g={garments.find((g) => g._id === i.garment)}
        />
      ))}
    </div>
  );
}
export default function Studio() {
  const { id } = useParams(),
    { outfits } = useData();
  const look = outfits.find((o) => o._id === id);
  return id && !look ? (
    <h2>Look unavailable</h2>
  ) : (
    <Composer key={id || "new"} row={look || {}} />
  );
}
function Composer({ row }) {
  const { garments, save } = useData(),
    go = useNavigate();
  const [items, set] = useState(row.items || []),
    [index, select] = useState(0),
    [history, record] = useState([]),
    [query, search] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const active = items[index];
  const matches = garments.filter((g) =>
    g.name.toLowerCase().includes(query.toLowerCase()),
  );
  function commit(next, n = index) {
    record((h) => [...h.slice(-59), { items, index }]);
    set(next);
    select(n);
  }
  function add(garment, x = 50, y = 50) {
    if (!garments.some((g) => g._id === garment)) return;
    if (items.length >= 40) return warn("A look can hold 40 pieces.");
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
      await save("outfits", row._id, {
        ...Object.fromEntries(new FormData(e.target)),
        items,
      });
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
          Styling <i>Studio</i>
        </h1>
        <div className="actions">
          <button
            disabled={!history.length}
            onClick={() => {
              const old = history.at(-1);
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
                <img draggable="false" src={src(g)} alt={g.name} />
              </button>
            ))}
          </div>
          {!!garments.length && !matches.length && <p>No matching pieces.</p>}
          {!garments.length && <Link to="/">Add pieces in Wardrobe</Link>}
        </aside>
        <div>
          <Board items={items} studio={{ index, select, update, add }} />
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
                      {i + 1}. {garments.find((g) => g._id === v.garment)?.name}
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
          <h2>Look details</h2>
          <Fields row={row} keys={["name", "occasion", "aesthetic", "notes"]} />
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={!items.length || busy}>
            Save look
          </button>
        </form>
      </section>
    </>
  );
}

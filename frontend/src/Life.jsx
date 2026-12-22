import { owned, transactions } from "./signals";
import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { src, useData, useNotes } from "./workspace";
import { dayKey, dayNumber } from "./Home";
import { Picker } from "./Atelier";
import { ready, slot } from "./stylist";
import { Board } from "./Studio";
const unique = (list) => [...new Set(list)];
const idsOf = (o) => unique(o.items.map((i) => i.garment));
export function Journal() {
  const { outfits, garments } = useData(),
    { rows, write, remove } = useNotes("wear");
  const [q] = useSearchParams(),
    [id, select] = useState(q.get("look") || outfits[0]?._id || ""),
    [date, when] = useState(dayKey()),
    [ids, set] = useState([]);
  const look = outfits.find((o) => o._id === id);
  const chosen = look ? idsOf(look) : ids;
  const name = look?.name || "Individual pieces";
  return (
    <>
      <div className="heading">
        <h1>
          Wear <i>diary</i>
        </h1>
        <Link to="/insights">See wear statistics →</Link>
      </div>
      <div className="duo">
        <div>
          <div className="fields">
            <label>
              Worn on
              <input
                type="date"
                value={date}
                max={dayKey()}
                onChange={(e) => when(e.target.value)}
              />
            </label>
            <label>
              Look
              <select value={id} onChange={(e) => select(e.target.value)}>
                <option value="">Pick individual pieces</option>
                {outfits.map((o) => (
                  <option key={o._id} value={o._id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {look ? (
            <Board items={look.items} background={look.background} />
          ) : (
            <Picker rows={garments} ids={ids} set={set} limit={180} />
          )}
          <button
            className="primary"
            disabled={!date || date > dayKey() || !chosen.length}
            onClick={() =>
              write(name, { date, garments: chosen, outfits: look ? [id] : [] })
            }
          >
            Log wear
          </button>
        </div>
        <div>
          <h2>History · {rows.length}</h2>
          {!rows.length && (
            <p>Log what you actually wore. Calendar plans stay separate.</p>
          )}
          {rows
            .sort((a, b) => b.payload.date.localeCompare(a.payload.date))
            .map((r) => (
              <section key={r._id}>
                <div className="line">
                  {r.payload.date} · {r.name}
                  <button onClick={() => remove(r._id)}>Remove</button>
                </div>
                <div
                  className="rail"
                  tabIndex={0}
                  role="group"
                  aria-label="Worn pieces"
                >
                  {garments
                    .filter((g) => r.payload.garments.includes(g._id))
                    .map((g) => (
                      <img key={g._id} alt={g.name} src={src(g)} />
                    ))}
                </div>
              </section>
            ))}
        </div>
      </div>
    </>
  );
}
function ranked(values) {
  const counts = new Map();
  for (const v of values) if (v) counts.set(v, (counts.get(v) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}
export function Rotation() {
  const { garments, outfits } = useData(),
    { rows: history } = useNotes("wear");
  const rows = history.filter((r) => r.payload.date <= dayKey());
  const events = transactions(garments, rows, dayKey(), outfits);
  const [days, set] = useState(30),
    [mode, filter] = useState("Most worn");
  const data = garments
    .map((g) => {
      const dates = rows
        .filter((r) => r.payload.garments.includes(g._id))
        .map((r) => r.payload.date)
        .sort();
      return {
        ...g,
        count: dates.length,
        last: dates.at(-1),
        age: dates.length
          ? dayNumber() - Date.parse(dates.at(-1)) / 86400000
          : Infinity,
      };
    })
    .sort((a, b) => b.count - a.count);
  const mine = data.filter(owned);
  const worn = data.filter((g) => g.count),
    priced = mine.filter((g) => g.price != null);
  const selected =
    mode === "Most worn"
      ? worn
      : mode === "Least worn"
        ? [...data].reverse()
        : mode === "Never worn"
          ? data.filter((g) => !g.count)
          : data.filter((g) => g.age >= days);
  const byId = new Map(garments.map((g) => [g._id, g]));
  const entries = rows.map((r) =>
    [...new Set(r.payload.garments)].filter((id) => byId.has(id)).sort(),
  );
  const all = entries.flat().map((id) => byId.get(id));
  const pairs = entries.flatMap((ids) =>
    ids.flatMap((id, i) => ids.slice(i + 1).map((other) => id + "|" + other)),
  );
  return (
    <>
      <div className="line">
        <h2>
          {Math.round((worn.filter(owned).length * 100) / (mine.length || 1))}%
          of owned pieces worn · ₹
          {priced.reduce((a, g) => a + g.price, 0).toLocaleString("en-IN")}{" "}
          across {priced.length} priced pieces
        </h2>
        <Link className="primary" to="/journal">
          Wear diary
        </Link>
      </div>
      <div className="duo">
        <div>
          <div className="filters">
            <select
              aria-label="Wear ranking"
              value={mode}
              onChange={(e) => filter(e.target.value)}
            >
              {[
                "Most worn",
                "Least worn",
                "Never worn",
                "Not worn recently",
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            {mode === "Not worn recently" && (
              <select
                aria-label="Days"
                value={days}
                onChange={(e) => set(+e.target.value)}
              >
                {[30, 60, 90].map((d) => (
                  <option key={d} value={d}>
                    {d} days
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="scrollList">
            {selected.map((g) => (
              <div className="line" key={g._id}>
                <img loading="lazy" src={src(g)} alt="" />
                <div>
                  {ready(g) ? (
                    <Link to={"/dress?pin=" + g._id}>{g.name}</Link>
                  ) : (
                    g.name
                  )}
                  <small>
                    {g.last || "Never worn"}{" "}
                    {g.count > 0 && g.price != null
                      ? " · ₹" + (g.price / g.count).toFixed(2) + " per wear"
                      : ""}
                  </small>
                </div>
                <b>{g.count}</b>
              </div>
            ))}
            {!selected.length && <p>No entries yet.</p>}
          </div>
        </div>
        <div>
          {[
            ["Months", rows.map((r) => r.payload.date.slice(0, 7))],
            ["Favourite colours", all.map((g) => g.colour)],
            ["Favourite styles", events.map((e) => e.style).filter(Boolean)],
            ["Pairs", pairs],
          ].map(([k, v]) => (
            <section key={k}>
              <h2>{k}</h2>
              {!v.length && <small>Log wears to see patterns.</small>}
              {ranked(v)
                .slice(0, 3)
                .map(([label, n]) => (
                  <div className="line" key={label}>
                    {k === "Pairs"
                      ? label
                          .split("|")
                          .map((id) => byId.get(id).name)
                          .join(" + ")
                      : label}
                    <b>{n}</b>
                  </div>
                ))}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
export function Wishes() {
  const { rows, write, remove } = useNotes("wish");
  return (
    <>
      <div className="heading">
        <h1>
          Wish<i>list</i>
        </h1>
      </div>
      <div className="duo">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              { name, text, price } = Object.fromEntries(new FormData(form));
            if (
              await write(name, {
                text,
                price: price ? Number(price) : undefined,
              })
            )
              form.reset();
          }}
        >
          <label>
            Piece
            <input name="name" required maxLength={100} />
          </label>
          <label>
            Estimated price (₹)
            <input type="number" min={0} step=".01" name="price" />
          </label>
          <label>
            Why this piece? Which looks would it complete?
            <textarea maxLength={2000} name="text" />
          </label>
          <button className="primary">Save wish</button>
        </form>
        <div>
          <h2>
            {rows.length} wishes · ₹
            {rows
              .reduce((s, r) => s + (r.payload.price || 0), 0)
              .toLocaleString("en-IN")}{" "}
            priced total
          </h2>
          {rows.map((r) => (
            <div key={r._id}>
              <div className="line">
                {r.name} ·{" "}
                {r.payload.price != null ? "₹" + r.payload.price : "Unpriced"}
                <button onClick={() => remove(r._id)}>Remove</button>
              </div>
              <p>{r.payload.text}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
export function Travel() {
  const { outfits, garments } = useData(),
    { rows, write, remove } = useNotes("trip");
  const [ids, set] = useState([]),
    [date, start] = useState(dayKey()),
    [end, finish] = useState(dayKey()),
    [name, title] = useState(""),
    [season, climate] = useState("Summer"),
    [occasion, event] = useState("Travel"),
    [limit, weight] = useState(7),
    [busy, wait] = useState(null);
  const pieces = (o) => garments.filter((g) => idsOf(o).includes(g._id));
  const score = (o) =>
    Number(o.occasion === occasion) * 4 +
    pieces(o).filter((g) => g.season === season || g.season === "All seasons")
      .length;
  const looks = outfits
    .filter((o) => pieces(o).every(ready))
    .sort((a, b) => score(b) - score(a));
  return (
    <>
      <div className="heading">
        <h1>
          Pack <i>light</i>
        </h1>
      </div>
      <div className="duo">
        <div>
          <label>
            Destination
            <input
              maxLength={100}
              value={name}
              onChange={(e) => title(e.target.value)}
            />
          </label>
          <div className="fields">
            <label>
              Depart
              <input
                type="date"
                value={date}
                onChange={(e) => start(e.target.value)}
              />
            </label>
            <label>
              Return
              <input
                type="date"
                min={date}
                value={end}
                onChange={(e) => finish(e.target.value)}
              />
            </label>
            <label>
              Season
              <select value={season} onChange={(e) => climate(e.target.value)}>
                {["Spring", "Summer", "Autumn", "Winter"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Occasion
              <input
                value={occasion}
                maxLength={100}
                onChange={(e) => event(e.target.value)}
              />
            </label>
          </div>
          <label>
            Allowance (kg)
            <input
              type="number"
              value={limit}
              min={0}
              onChange={(e) => weight(+e.target.value)}
            />
          </label>
          <p>
            Ready looks ranked by season and occasion. Each piece goes into the
            list once.
          </p>
          <Picker rows={looks} ids={ids} set={set} />
          <button
            className="primary"
            disabled={
              !ids.length ||
              !date ||
              !end ||
              end < date ||
              limit <= 0 ||
              !name.trim()
            }
            onClick={async () => {
              if (
                await write(name, {
                  date,
                  end,
                  outfits: ids,
                  garments: unique(
                    looks.filter((o) => ids.includes(o._id)).flatMap(idsOf),
                  ),
                  tags: [season, occasion, String(limit)],
                  checked: [],
                })
              ) {
                set([]);
                title("");
              }
            }}
          >
            Make packing list
          </button>
        </div>
        <div>
          <h2>Trips</h2>
          {rows.map((r) => {
            const p = r.payload,
              list = garments.filter((g) => p.garments.includes(g._id)),
              kg = list.reduce((a, g) => a + (g.weight || 0), 0) / 1000;
            return (
              <section key={r._id} className="brief">
                <h2>{r.name}</h2>
                <p>
                  {p.date} – {p.end} · {p.tags.slice(0, 2).join(" / ")}
                </p>
                <p>
                  {p.checked.length} / {list.length} packed · {kg.toFixed(2)} /{" "}
                  {p.tags[2]} kg {kg > +p.tags[2] ? "Over allowance" : ""} ·{" "}
                  {list.filter((g) => g.weight == null).length} weights unknown
                </p>
                {list.map((g) => (
                  <label key={g._id} className="check">
                    <input
                      type="checkbox"
                      disabled={!!busy}
                      checked={
                        busy?.trip === r._id && busy?.piece === g._id
                          ? busy.value
                          : p.checked.includes(g._id)
                      }
                      onChange={async (e) => {
                        wait({
                          trip: r._id,
                          piece: g._id,
                          value: e.target.checked,
                        });
                        await write(
                          r.name,
                          {
                            ...p,
                            checked: e.target.checked
                              ? [...p.checked, g._id]
                              : p.checked.filter((k) => k !== g._id),
                          },
                          r._id,
                        );
                        wait(false);
                      }}
                    />
                    {g.name} · {g.state || "Ready"}
                  </label>
                ))}
                <button onClick={() => remove(r._id)}>Remove trip</button>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
const rules = [
  "10 pieces, 10 looks",
  "7 pieces, 7 looks",
  "30 days without buying",
  "Five accessories",
  "One dress, five ways",
  "Monochrome week",
];
export function Capsules() {
  const { garments, outfits } = useData(),
    { rows, write, remove } = useNotes("capsule"),
    { rows: wear } = useNotes("wear");
  const [ids, set] = useState([]),
    [mode, choose] = useState(0);
  const limit = [10, 7, 500, 5, 1, 500][mode],
    pool = garments.filter(
      (g) =>
        ready(g) &&
        (mode === 4 ? slot(g) === 2 : mode === 3 ? slot(g) > 4 : true),
    );
  const choices = mode === 2 ? pool.slice(0, 500).map((g) => g._id) : ids;
  return (
    <>
      <div className="heading">
        <h1>
          Capsule <i>challenges</i>
        </h1>
      </div>
      <div className="duo">
        <div>
          <select
            aria-label="Capsule rule"
            value={mode}
            onChange={(e) => {
              choose(+e.target.value);
              set([]);
            }}
          >
            {rules.map((k, i) => (
              <option key={k} value={i}>
                {k}
              </option>
            ))}
          </select>
          <p>
            {
              [
                "Save ten different combinations from your selection.",
                "Make seven distinct outfits with these pieces.",
                "Log wears on 30 distinct days. A recorded purchase resets your count.",
                "Use each selected accessory in a saved look.",
                "Save five combinations featuring the same dress.",
                "Save seven single-colour combinations from your capsule.",
              ][mode]
            }
          </p>
          {mode !== 2 && (
            <Picker rows={pool} ids={ids} set={set} limit={limit} />
          )}
          <button
            className="primary"
            disabled={!choices.length || (limit < 500 && ids.length !== limit)}
            onClick={async () => {
              if (
                await write(rules[mode], { garments: choices, date: dayKey() })
              )
                set([]);
            }}
          >
            Start capsule
          </button>
        </div>
        <div>
          <h2>My capsules</h2>
          {rows.map((r) => {
            const i = rules.indexOf(r.name),
              keys = r.payload.garments,
              goal = [10, 7, 30, 5, 5, 7][i];
            const sets = outfits
              .filter((o) => o.createdAt >= r.createdAt)
              .map(idsOf);
            const last = garments
              .map((g) => g.purchased)
              .filter((d) => d && d <= dayKey())
              .sort()
              .at(-1);
            const n =
              i === 2
                ? unique(
                    wear
                      .filter(
                        (w) =>
                          w.payload.date >= r.payload.date &&
                          (!last || w.payload.date > last),
                      )
                      .map((w) => w.payload.date),
                  ).length
                : i === 3
                  ? keys.filter((k) => sets.some((a) => a.includes(k))).length
                  : unique(
                      sets
                        .filter((a) =>
                          i === 4
                            ? a.includes(keys[0])
                            : a.every((k) => keys.includes(k)) &&
                              (i !== 5 ||
                                unique(
                                  garments
                                    .filter((g) => a.includes(g._id))
                                    .map((g) => g.colour),
                                ).length === 1),
                        )
                        .map((a) => a.sort().join()),
                    ).length;
            return (
              <section key={r._id} className="brief">
                <h2>{r.name}</h2>
                <p>
                  {r.payload.date} · {n} / {goal} {n >= goal ? "Complete" : ""}
                </p>
                <meter
                  aria-label="Progress"
                  max={goal}
                  value={Math.min(n, goal)}
                />
                <div className="line">
                  <Link to={"/dress?capsule=" + r._id}>Style capsule</Link>
                  <button onClick={() => remove(r._id)}>Remove</button>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}

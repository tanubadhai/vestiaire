import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { src, useData } from "./workspace";
import { usePersonal } from "./Taste";
import { transactions, tally } from "./signals";
import { dayKey } from "./Home";
import { benchmark, buying } from "./lab";
import { editUrl } from "./FashionEdit";
const pct = (n) => (n == null ? "—" : Math.round(n * 100) + "%");
export default function Lab() {
  const { garments, preferences, notes, outfits } = useData();
  const { rows, visible } = usePersonal();
  const [id, pick] = useState(""),
    [price, cost] = useState(1500),
    [uses, wear] = useState(15);
  const g =
    garments.find((g) => g._id === id) ||
    visible[0]?.pieces.find(Boolean) ||
    garments[0];
  const stats = useMemo(
    () => benchmark(garments, rows, preferences.ratings),
    [garments, rows, preferences.ratings],
  );
  if (!g) return <Link to="/wardrobe">Add a piece to get started</Link>;
  const owned = garments.filter((p) => p.owned);
  const { matches, looks } = buying(g, owned, visible);
  const events = transactions(garments, notes, dayKey(), outfits);
  const links = [
    ...visible.map((r) => r.pieces),
    ...events.map((r) => r.pieces),
    ...outfits.map((o) =>
      o.items.map((i) => garments.find((p) => p._id === i.garment)),
    ),
  ].filter((group) => group.includes(g));
  const neighbours = tally(links.flat().filter((p) => p && p !== g)).slice(
    0,
    8,
  );
  return (
    <section className="lab">
      <div className="heading">
        <h1>
          Style <i>lab</i>
        </h1>
        <Link to="/insights">All insights ↗</Link>
      </div>
      <div className="labSpread">
        <div>
          <small>01 / Shopping decisions</small>
          <h2>Would I wear it?</h2>
          <label>
            Consider a piece
            <select value={g._id} onChange={(e) => pick(e.target.value)}>
              {garments.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <div className="labPrice">
            <label>
              Price in ₹
              <input
                min="0"
                type="number"
                value={price}
                onChange={(e) => cost(e.target.value)}
              />
            </label>
            <label>
              Expected wears
              <input
                min="1"
                type="number"
                value={uses}
                onChange={(e) => wear(e.target.value)}
              />
            </label>
          </div>
          <h3>
            {uses >= 1 && price >= 0 && price !== ""
              ? "₹" + (price / uses).toFixed(2) + " per wear"
              : "Check your estimate"}
          </h3>
          <p>
            {matches.length
              ? matches.length +
                " similar pieces owned, including " +
                matches[0].name +
                ". Try styling that first."
              : "No other owned piece matches this category and colour."}
          </p>
          <p>
            {looks.length} compatible looks with your {owned.length} owned
            pieces. We substitute the selected piece into ready looks and check
            colour, silhouette and occasion.
          </p>
          {looks.slice(0, 3).map((r) => (
            <Link key={r.edit.name} to={editUrl(r.edit)}>
              See base look · {r.edit.name} ↗{" "}
            </Link>
          ))}
          <Link to="/wardrobe">Mark pieces as owned ↗</Link>
        </div>
        <div>
          <small>02 / Wardrobe connections</small>
          <div className="orbit" key={g._id}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              {neighbours.map(([p], i) => (
                <line
                  key={p._id}
                  x1="50"
                  y1="50"
                  x2={50 + 38 * Math.sin((i * Math.PI) / 4)}
                  y2={50 - 38 * Math.cos((i * Math.PI) / 4)}
                  stroke="currentColor"
                  strokeWidth=".25"
                />
              ))}
            </svg>
            <img src={src(g)} alt={g.name} />
            {neighbours.map(([p, n], i) => (
              <button
                key={p._id}
                title={p.name + " · " + n + " connections"}
                onClick={() => pick(p._id)}
                style={{
                  left: 50 + 38 * Math.sin((i * Math.PI) / 4) + "%",
                  top: 50 - 38 * Math.cos((i * Math.PI) / 4) + "%",
                }}
              >
                <img src={src(p)} alt={p.name} />
              </button>
            ))}
          </div>
          <p aria-live="polite">
            {g.name} · {links.length} appearances in recommendations, saved
            looks and wears.{" "}
            {neighbours.length
              ? "Select a neighbour to follow the connection."
              : "Save a look to make a connection."}
          </p>
        </div>
      </div>
      <section className="modelCard">
        <small>03 / Ranking quality</small>
        <h2>How well do we know you?</h2>
        {stats ? (
          <>
            <p>
              Trained on {stats.training} earlier votes. The last five rated
              looks are withheld and ranked by predicted affinity. Small samples
              vary.
            </p>
            <div className="metrics">
              {[
                ["Precision @3", stats.precision],
                ["Random expectation", stats.random],
                ["Recall @3", stats.recall],
                ["NDCG @3", stats.ndcg],
              ].map(([k, n]) => (
                <div key={k}>
                  {k}
                  <h3>{pct(n)}</h3>
                </div>
              ))}
            </div>
            <p>
              Precision counts likes among the top three. Recall measures likes
              recovered. NDCG rewards earlier hits. A dash means no held-out
              likes.
            </p>
          </>
        ) : (
          <p>
            Rate 10 different available looks with Like or Dislike and no reason
            to compare your personal ranking with a random baseline.
          </p>
        )}
        <Link className="primary" to="/swipe">
          Rate looks ↗
        </Link>
      </section>
    </section>
  );
}

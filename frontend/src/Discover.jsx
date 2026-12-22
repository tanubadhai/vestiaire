import { edits } from "./edits";
import { swatch } from "./shades";
import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Vote, usePersonal } from "./Taste";
import { useData } from "./workspace";
import { alternatives, recreate, why } from "./recommendations";
import { Board } from "./Studio";
import { editUrl } from "./FashionEdit";
import { layout } from "./stylist";
import { Modal } from "./ui";

const unique = (a) => [...new Set(a.filter(Boolean))];
const colours = (r) => unique(r.pieces.map((g) => g?.colour));
function Swatches({ row, pick }) {
  return (
    <div className="swatches">
      {colours(row).map((c) => (
        <button
          type="button"
          key={c}
          title={c}
          aria-label={c}
          disabled={!pick}
          style={{ backgroundColor: swatch(c) }}
          onClick={() => pick(c)}
        />
      ))}
    </div>
  );
}
function Preview({ row }) {
  return (
    <>
      <Board items={layout(row.pieces)} background="Paper" />
      <h3>{row.edit.name}</h3>
      <small>
        {row.edit.style} · {row.edit.occasion}
      </small>
    </>
  );
}
export function Discover() {
  const [q, query] = useSearchParams(),
    { model, rows, visible } = usePersonal(),
    { preferences, remember, garments } = useData();
  const pins = preferences.pins || [],
    boards = unique(pins.map((p) => p.board));
  const [board, setBoard] = useState("My inspiration"),
    [view, setView] = useState("For you"),
    [style, setStyle] = useState(""),
    [colour, setColour] = useState(""),
    [occasion, setOccasion] = useState(""),
    [pair, compare] = useState([]),
    [remix, setRemix] = useState(null),
    [limit, show] = useState(12);
  const [shared, share] = useState("");
  const similar = rows.find((r) => r.edit.name === q.get("similar"));
  const shortlist = similar
    ? [
        similar,
        ...alternatives(similar, visible).filter(
          (r) => r.edit.name !== similar.edit.name,
        ),
      ]
    : view === "For you"
      ? visible
      : rows.filter((r) =>
          view === "Hidden"
            ? model.hidden.has(r.edit.name)
            : view === "Liked"
              ? model.liked.has(r.edit.name)
              : pins.some(
                  (p) => p.board === view.slice(6) && p.name === r.edit.name,
                ),
        );
  const list = shortlist.filter(
    (r) =>
      (!style || r.edit.style === style) &&
      (!colour || colours(r).includes(colour)) &&
      (!occasion || r.edit.occasion === occasion),
  );
  function reset() {
    setView("For you");
    query({});
    setStyle("");
    setColour("");
    setOccasion("");
    show(12);
  }
  const options = (a) =>
    unique(a)
      .sort()
      .map((v) => <option key={v}>{v}</option>);
  return (
    <section className="discovery">
      <div className="stylistHeading">
        <div>
          <small>01 / Personal stylist</small>
          <h1>
            For <i>you</i>
          </h1>
        </div>
        <p>
          Like the looks you want to see more of. Skip one for today or hide it
          with Dislike. Tap a colour to follow it through the collection.
        </p>
      </div>
      <div className="editLinks">
        <Link to="/swipe">Swipe to rate →</Link>
        <Link to="/dna">Style DNA →</Link>
        <Link to="/boutique">Boutique →</Link>
      </div>
      <div className="filters">
        <select
          aria-label="Collection"
          value={view}
          onChange={(e) => {
            query({});
            setView(e.target.value);
            if (e.target.value.startsWith("Board "))
              setBoard(e.target.value.slice(6));
          }}
        >
          {[
            "For you",
            "Liked",
            "Hidden",
            ...boards.map((b) => "Board " + b),
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Aesthetic"
          value={style}
          onChange={(e) => setStyle(e.target.value)}
        >
          <option value="">All aesthetics</option>
          {options(rows.map((r) => r.edit.style))}
        </select>
        <select
          aria-label="Palette"
          value={colour}
          onChange={(e) => setColour(e.target.value)}
        >
          <option value="">All colours</option>
          {options(rows.flatMap(colours))}
        </select>
        <select
          aria-label="Occasion"
          value={occasion}
          onChange={(e) => setOccasion(e.target.value)}
        >
          <option value="">All occasions</option>
          {options(rows.map((r) => r.edit.occasion))}
        </select>
        <button onClick={reset}>Clear filters</button>
      </div>
      {shared && (
        <label>
          Public catalogue look only · no personal data
          <input
            aria-label="Share link"
            readOnly
            value={shared}
            onFocus={(e) => e.target.select()}
          />
        </label>
      )}
      <div className="pinbar">
        <label>
          Pin to{" "}
          <input
            maxLength={40}
            placeholder="Board name"
            list="shelves"
            value={board}
            onChange={(e) => setBoard(e.target.value)}
          />
        </label>
        <datalist id="shelves">{options(boards)}</datalist>
        <span>
          {list.length} looks {similar && "similar to " + similar.edit.name}
        </span>
        <Link to="/week">Plan a week →</Link>
      </div>
      {pair.length === 1 && (
        <button className="compareBar" onClick={() => compare([])}>
          Comparing {pair[0].edit.name} · Pick a second look or cancel ×
        </button>
      )}
      {!list.length && (
        <p>
          No ready looks here. Check your filters and{" "}
          <Link to="/wardrobe">wardrobe availability</Link>.
        </p>
      )}
      <div className="inspiration">
        {list.slice(0, limit).map((row, i) => {
          const { edit } = row,
            name = edit.name,
            pinned = (p) => p.name === name && p.board === board.trim(),
            saved = pins.some(pinned);
          return (
            <article key={name}>
              <Link to={editUrl(edit)}>
                <Preview row={row} />
              </Link>
              <Swatches row={row} pick={setColour} />
              <p>{why(row, model)}</p>
              {i % 3 === 0 && <p>{edit.tip}</p>}
              <Vote look={edit} more={false} />
              <div className="vote lookTools">
                <button
                  disabled={!board.trim()}
                  aria-pressed={saved}
                  onClick={() =>
                    remember(
                      "pins",
                      saved
                        ? pins.filter((p) => !pinned(p))
                        : [...pins, { name, board: board.trim() }],
                    )
                  }
                >
                  {saved ? "Unpin" : "Pin"}
                </button>
                <button
                  onClick={() => {
                    const url =
                      location.origin +
                      "/discover?demo=" +
                      encodeURIComponent(edit.style) +
                      "&similar=" +
                      encodeURIComponent(name);
                    if (edits.some((e) => e.name === name)) {
                      share(url);
                      navigator.clipboard?.writeText(url).catch(() => {});
                      window.scrollTo(0, 0);
                    }
                  }}
                >
                  Share
                </button>
                <button
                  onClick={() =>
                    setRemix({ ...row, pieces: recreate(row, garments) })
                  }
                >
                  Recreate
                </button>
                <button
                  onClick={() =>
                    compare(pair[0]?.edit.name === name ? [] : [...pair, row])
                  }
                >
                  {pair[0]?.edit.name === name ? "Cancel" : "Compare"}
                </button>
                <button
                  onClick={() => {
                    reset();
                    query({ similar: name });
                    window.scrollTo(0, 0);
                  }}
                >
                  Similar
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {limit < list.length && (
        <button className="outline" onClick={() => show(limit + 12)}>
          Show more
        </button>
      )}
      {pair.length === 2 && (
        <Modal title="Side by side" close={() => compare([])}>
          <div className="versus">
            {pair.map((row) => (
              <div key={row.edit.name}>
                <Preview row={row} />
                <Swatches row={row} />
                <p>{row.edit.tip}</p>
                <Link to={editUrl(row.edit)}>Wear this →</Link>
              </div>
            ))}
          </div>
          <p>
            {
              pair[0].pieces.filter((g) => g && pair[1].pieces.includes(g))
                .length
            }{" "}
            pieces in common
          </p>
        </Modal>
      )}
      {remix && (
        <Modal title="From your wardrobe" close={() => setRemix(null)}>
          <Preview row={remix} />
          <p>
            {remix.pieces.filter((g) => g && !g.asset).length} matching personal
            pieces. We kept the originals for the remaining slots.
          </p>
          <div className="actions">
            <Link
              to="/studio"
              className="primary"
              state={{
                draft: {
                  name: remix.edit.name,
                  items: layout(remix.pieces),
                  aesthetic: remix.edit.style,
                  occasion: remix.edit.occasion,
                },
              }}
            >
              Edit in studio
            </Link>
            <Link to="/wardrobe">Add clothes</Link>
          </div>
        </Modal>
      )}
    </section>
  );
}

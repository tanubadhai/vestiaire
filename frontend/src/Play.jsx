import { taste } from "./recommendations";
import { Vote } from "./Taste";
import { CollectionPhoto } from "./CollectionPhoto";
import { swapOptions, themes, feature, themeScore } from "./themes";
import { rankLooks, nextLook, advice } from "./styling";

import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Lock, Unlock, RefreshCw, ArrowRight, X } from "lucide-react";
import { useData, useNotes, src } from "./workspace";
import { Board } from "./Studio";
import { Icon, Filter } from "./ui";
import { dayKey, dayNumber } from "./Home";
import {
  slot,
  slots,
  layout,
  ready,
  recommend,
  challenges,
  grade,
} from "./stylist";
export function Dress() {
  const data = useData();
  const { garments, outfits, save, warn } = data;
  const model = React.useMemo(
    () => taste(data, dayKey()),
    [data.garments, data.outfits, data.notes, data.preferences],
  );
  const { rows: profiles } = useNotes("quiz"),
    { rows: wear } = useNotes("wear"),
    { write } = useNotes("challenge");
  const [q] = useSearchParams();
  const brief = Array.isArray(challenges[q.get("brief")])
      ? Number(q.get("brief"))
      : 0,
    playing = q.has("brief");
  const base = outfits.find((o) => o._id === q.get("look"));
  const capsule = useNotes("capsule").rows.find(
    (r) => r._id === q.get("capsule"),
  );
  const allowed = capsule?.payload.garments;
  const pin = garments.find(
    (g) =>
      g._id === (allowed?.length === 1 ? allowed[0] : q.get("pin")) && ready(g),
  );
  const [locks, lock] = useState(pin ? [slot(pin)] : []),
    [filters, filter] = useState({
      aesthetic: q.get("style") || "",
      colour: q.get("colour") || "",
    }),
    [saved, notify] = useState(""),
    [busy, wait] = useState(false),
    [name, title] = useState(
      playing ? challenges[brief][0] : base ? base.name + " remix" : "",
    );
  const unused = new Set(
    garments
      .filter(
        (g) => !outfits.some((o) => o.items.some((i) => i.garment === g._id)),
      )
      .map((g) => g._id),
  );
  const recent = new Set(
    wear
      .filter((r) => dayNumber() - Date.parse(r.payload.date) / 86400000 < 7)
      .flatMap((r) => r.payload.garments),
  );
  const pools = slots.map((_, i) =>
    garments.filter(
      (g) =>
        slot(g) === i &&
        ready(g) &&
        (!allowed ||
          allowed.includes(g._id) ||
          capsule.name.startsWith("One dress") ||
          (capsule.name === "Five accessories" && i < 5)),
    ),
  );
  const [mood, style] = useState(() =>
    themes.includes(q.get("direction"))
      ? q.get("direction")
      : themes.includes(q.get("style"))
        ? q.get("style")
        : "",
  );
  const [message, explain] = useState("");
  const rank = (old, options = filters, mode = mood, includeHidden = false) =>
    rankLooks({
      pools,
      model,
      includeHidden,
      old,
      locks,
      filters: options,
      mood: mode,
      profile: profiles[0]?.payload.tags,
      unused,
      recent,
      brief: playing ? brief : undefined,
      outfits,
    });
  function fill(
    old,
    indices,
    clear = false,
    preferences = filters,
    direction = mood,
  ) {
    const next = clear
      ? old.map((g, i) => (locks.includes(i) ? g : null))
      : [...old];
    indices.forEach((i) => {
      if (locks.includes(i)) return;
      if (i === 2) {
        if (locks.some((n) => n < 2 && old[n])) return;
        next[0] = next[1] = null;
      }
      if (i < 2) {
        if (locks.includes(2) && old[2]) return;
        next[2] = null;
      }
      const target = preferences.colour;
      const occasion =
        preferences.occasion ||
        (!clear && concept?.edit.occasion) ||
        base?.occasion ||
        next[2]?.occasion ||
        next[0]?.occasion;
      const candidates = swapOptions(pools[i], next, i, direction);
      next[i] =
        recommend(
          candidates,
          old[i],
          { ...preferences, colour: target, occasion },
          profiles[0]?.payload.tags || [],
          unused,
          recent,
          next,
          direction && import.meta.env.MODE === "cloud"
            ? (g) => {
                const trial = [...next];
                trial[i] = g;
                return themeScore(trial, direction);
              }
            : undefined,
        ) ||
        ((!direction || candidates.includes(old[i])) &&
        (!preferences.exclude || !recent.has(old[i]?._id))
          ? old[i]
          : null);
    });
    return next;
  }
  const initial = React.useMemo(() => {
    if (base || capsule) return null;
    const choices = rank(
      pin ? slots.map((_, i) => (slot(pin) === i ? pin : null)) : [],
      filters,
      mood,
      q.has("edit"),
    );
    return choices.find((r) => r.edit.name === q.get("edit")) || choices[0];
  }, []);
  const [concept, describe] = useState(initial);
  const [pieces, set] = useState(() => {
    if (initial) return initial.pieces;
    const a = slots.map(() => null);
    if (base)
      for (const i of base.items) {
        const g = garments.find((g) => g._id === i.garment);
        if (g && ready(g)) a[slot(g)] = g;
      }
    if (pin) a[slot(pin)] = pin;
    return base
      ? a
      : fill(a, [...(slot(pin || {}) === 2 ? [2] : [0, 1]), 4, 5, 6]);
  });
  const selected = pieces.filter(Boolean),
    items = layout(pieces),
    checks = grade(brief, selected, unused, outfits),
    score = checks.reduce((n, [v, , pass]) => n + (pass ? v : 0), 0);
  function change(a, idea = null) {
    explain("");
    set(a);
    describe(idea);
    notify("");
  }
  function restyle(options = filters, mode = mood, cycle = false) {
    const ranked = rank(pieces, options, mode);
    const idea = cycle
      ? nextLook(ranked, pieces, concept?.edit.name)
      : ranked[0];
    if (idea) {
      style(mode);
      return change(idea.pieces, idea);
    }
    if (mode && import.meta.env.MODE === "cloud") {
      const eligible = pieces.every(
        (g, i) => !locks.includes(i) || !g || feature(g, mode),
      );
      const has = (i) =>
        pools[i].some(
          (g) => feature(g, mode) && (!options.exclude || !recent.has(g._id)),
        );
      const dress =
        locks.includes(2) ||
        (!locks.some((i) => i < 2) &&
          has(2) &&
          (!pieces[2] || !has(0) || !has(1)));
      if (eligible && (dress ? has(2) : has(0) && has(1))) {
        const base = pieces.map((g, i) =>
          locks.includes(i) || feature(g, mode) ? g : null,
        );
        const suggestion = fill(
          base,
          [...(dress ? [2] : [0, 1]), 3, 4, 5, 6, 7],
          true,
          options,
          mode,
        );
        if (
          (suggestion[2] || (suggestion[0] && suggestion[1])) &&
          themeScore(suggestion, mode)
        ) {
          style(mode);
          return change(suggestion);
        }
      }
    }
    if (mode) {
      explain(
        "No complete " +
          mode +
          " look fits. Unlock pieces or change availability and try again.",
      );
      return;
    }
    style("");
    const dress =
      locks.includes(2) ||
      (!locks.some((i) => i < 2) &&
        pools[2].length &&
        (!pieces[2] || !pools[0].length));
    change(
      fill(pieces, [...(dress ? [2] : [0, 1]), 4, 5, 6], true, options, mode),
    );
  }
  const choices = pools.map((pool, i) =>
    swapOptions(pool, pieces, i, mood).filter(
      (g) => !filters.exclude || !recent.has(g._id) || g === pieces[i],
    ),
  );
  const finishSlots = [4, 5, 6, 7].filter(
    (i) => !pieces[i] && choices[i].length,
  );
  const draft = {
    items,
    name: name.trim() || concept?.edit.name || "",
    occasion: concept?.edit.occasion || filters.occasion || "",
    aesthetic: concept?.edit.style || mood || filters.aesthetic || "",
  };
  async function submit() {
    wait(true);
    try {
      const result = await save("outfits", null, {
        ...draft,
        name: draft.name || "Daily edit " + dayKey(),
      });
      notify("Saved to Lookbook");
      if (
        playing &&
        (await write(challenges[brief][0], {
          score,
          outfits: [result._id],
          date: dayKey(),
          garments: selected.map((g) => g._id),
        }))
      )
        notify("Challenge saved · " + score + "/100");
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  if (!selected.length && !garments.some(ready))
    return <Link to="/wardrobe">Make a piece ready in Wardrobe</Link>;
  return (
    <>
      <div className="heading">
        <h1>
          {playing ? (
            challenges[brief][0]
          ) : (
            <>
              Dress <i>me</i>
            </>
          )}
        </h1>
        <div className="actions">
          <button
            className="outline"
            onClick={() => {
              if (finishSlots.length) change(fill(pieces, finishSlots));
              else
                change(
                  fill(
                    pieces,
                    [5, 6].filter((i) => !locks.includes(i)),
                  ),
                );
            }}
          >
            {finishSlots.length ? "Finish my look" : "Restyle accessories"}
          </button>
          <button
            className="primary"
            onClick={() => restyle(filters, mood, true)}
          >
            Next look <ArrowRight />
          </button>
        </div>
      </div>
      <div className="filters">
        {!capsule && (
          <select
            aria-label="Style direction"
            value={mood}
            onChange={(e) => {
              restyle(filters, e.target.value);
            }}
          >
            <option value="">All directions</option>
            {themes.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        )}
        {["aesthetic", "colour", "season", "occasion"].map((k) => (
          <Filter
            key={k}
            rows={garments}
            field={k}
            value={filters[k] || ""}
            change={(v) => {
              const options = { ...filters, [k]: v };
              filter(options);
              restyle(
                options,
                k === "aesthetic" && themes.includes(v) ? v : mood,
              );
            }}
          />
        ))}
        {[
          ["exclude", "Skip worn this week"],
          ["forgotten", "Prefer unused"],
        ].map(([k, t]) => (
          <label className="check" key={k}>
            <input
              type="checkbox"
              checked={!!filters[k]}
              onChange={() => {
                const options = { ...filters, [k]: !filters[k] };
                filter(options);
                restyle(options);
              }}
            />
            {t}
          </label>
        ))}
      </div>
      {message && <p role="status">{message}</p>}
      {capsule && <Link to="/capsule">{capsule.name} →</Link>}
      <div className="stylingNote" aria-live="polite">
        <div>
          <h2>{concept?.edit.name || "Your combination"}</h2>
          <small>
            {concept
              ? concept.edit.style + " · " + concept.edit.occasion
              : "Lock a piece to build around it"}
          </small>
        </div>
        <p>{concept?.exact ? concept.edit.tip : advice(pieces)}</p>
        <Link to={mood ? "/edits?style=" + encodeURIComponent(mood) : "/edits"}>
          Browse edits →
        </Link>
      </div>
      {concept?.exact && <Vote key={concept.edit.name} look={concept.edit} />}
      <section className="duo">
        <div>
          <div className="turn" key={selected.map((g) => g._id).join()}>
            {items.length ? (
              <Board items={items} />
            ) : (
              <h2>Pick a piece to start</h2>
            )}
          </div>
          {playing && (
            <div className="brief">
              <h2>{score} / 100</h2>
              {checks.map(([n, t, ok]) => (
                <p key={t}>
                  {ok ? "Met" : "Try"} · {t} ({n})
                </p>
              ))}
            </div>
          )}
        </div>
        <div>
          {slots.map((label, i) => {
            const g = pieces[i],
              locked = locks.includes(i);
            return (
              <div key={label} className="slot">
                {g ? <CollectionPhoto alt="" src={src(g)} /> : <span />}
                <label>
                  {label}
                  <select
                    disabled={
                      locked ||
                      (i < 2 && locks.includes(2)) ||
                      (i === 2 && locks.some((n) => n < 2))
                    }
                    value={g?._id || ""}
                    onChange={(e) => {
                      const a = [...pieces];
                      a[i] = pools[i].find((g) => g._id === e.target.value);
                      if (a[i] && i === 2) a[0] = a[1] = null;
                      if (a[i] && i < 2) a[2] = null;
                      change(a);
                    }}
                  >
                    <option value="">None</option>
                    {choices[i].map((g) => (
                      <option key={g._id} value={g._id}>
                        {g.brand ? g.brand + " · " + g.name : g.name}
                      </option>
                    ))}
                  </select>
                </label>
                <Icon
                  label={"Swap " + label}
                  disabled={
                    locked ||
                    !choices[i].some((candidate) => candidate !== g) ||
                    (i < 2 && locks.includes(2)) ||
                    (i === 2 && locks.some((n) => n < 2))
                  }
                  onClick={() => change(fill(pieces, [i]))}
                >
                  <RefreshCw />
                </Icon>
                <Icon
                  disabled={!g}
                  aria-pressed={locked}
                  label={"Lock " + label}
                  onClick={() =>
                    lock(locked ? locks.filter((n) => n !== i) : [...locks, i])
                  }
                >
                  {locked ? <Lock /> : <Unlock />}
                </Icon>
                <Icon
                  label={"Remove " + label}
                  disabled={!g || locked}
                  onClick={() =>
                    change(pieces.map((g, n) => (i === n ? null : g)))
                  }
                >
                  <X />
                </Icon>
              </div>
            );
          })}
          <p>
            {selected.every((g) => g.price != null)
              ? "Total ₹" + selected.reduce((a, g) => a + g.price, 0)
              : "Some prices unknown"}
          </p>
          <input
            aria-label="Look name"
            placeholder={concept?.edit.name || "Name your look"}
            maxLength={100}
            value={name}
            onChange={(e) => title(e.target.value)}
          />
          <div className="filters">
            <button
              className="primary"
              disabled={!items.length || busy || !!saved}
              onClick={submit}
            >
              {playing ? "Submit challenge" : "Save outfit"}
            </button>
            <Link to="/studio" state={{ draft }}>
              Edit in Studio
            </Link>
            <Link to="/mirror" state={{ draft }}>
              Compare photos
            </Link>
          </div>
          {saved && (
            <Link role="status" to={playing ? "/challenges" : "/lookbook"}>
              {saved} →
            </Link>
          )}
        </div>
      </section>
    </>
  );
}
export function Challenges() {
  const { rows, remove } = useNotes("challenge"),
    { outfits, garments } = useData();
  const today = dayNumber() % challenges.length;
  const wins = rows.filter((r) => r.payload.score === 100);
  return (
    <>
      <div className="heading">
        <h1>
          Style <i>challenges</i>
        </h1>
        <Link to="/capsule" className="outline">
          Capsule challenges
        </Link>
      </div>
      <div className="brief prompt">
        <div>
          <small>Today's brief</small>
          <h2>{challenges[today][0]}</h2>
          <p>{challenges[today][1]}</p>
          <Link className="primary" to={"/dress?brief=" + today}>
            Start styling
          </Link>
        </div>
        <div className="accessoryArt">
          {["Bags", "Jewellery", "Shoes"].map((category, i) => {
            const pool = garments.filter((g) => g.category === category);
            const g = pool[(today + i) % pool.length];
            return (
              g && <CollectionPhoto key={category} src={src(g)} alt={g.name} />
            );
          })}
        </div>
      </div>
      <h2>Choose a brief</h2>
      <div className="directory">
        {challenges.map(([k, t], i) => (
          <Link key={k} to={"/dress?brief=" + i}>
            {k}
            <small>
              {t} · Best{" "}
              {Math.max(
                0,
                ...rows.filter((r) => r.name === k).map((r) => r.payload.score),
              )}
              /100
            </small>
          </Link>
        ))}
      </div>
      <h2>Achievements</h2>
      {[
        "First submission",
        "Perfect score",
        "Three different briefs mastered",
        "Accessory expert",
        "Colour curator",
      ].map((s, i) => (
        <p key={s}>
          {[
            rows.length,
            wins.length,
            new Set(wins.map((r) => r.name)).size >= 3,
            wins.some((r) => r.name === challenges[1][0]),
            wins.some((r) => r.name === challenges[5][0]),
          ][i]
            ? "Earned"
            : "Locked"}{" "}
          · {s}
        </p>
      ))}
      <h2>Past entries</h2>
      {rows.map((r) => (
        <div className="line" key={r._id}>
          {outfits.some((o) => o._id === r.payload.outfits[0]) ? (
            <Link to={"/studio/" + r.payload.outfits[0]}>{r.name}</Link>
          ) : (
            r.name
          )}{" "}
          · {r.payload.date} · {r.payload.score}/100
          <button onClick={() => remove(r._id)}>Remove</button>
        </div>
      ))}
    </>
  );
}
export function Quiz() {
  const { garments } = useData(),
    { rows, write, remove } = useNotes("quiz");
  const [answers, set] = useState([]),
    [page, next] = useState(0);
  const questions = [
    "A slow Sunday",
    "An interview",
    "Your signature accessory",
    "A dinner invitation",
    "A train journey",
    "An outdoor concert",
    "A winter afternoon",
    "A celebration",
  ];
  const relevant =
    [
      [0, 1],
      [0, 3],
      [5, 6, 7],
      [2, 6],
      [4, 5],
      [0, 1, 4],
      [3, 7],
      [2, 6],
    ][answers.length] || [];
  const samples = garments.filter(
    (g) => g.aesthetic && relevant.includes(slot(g)),
  );
  const choices = (samples.length >= 4 ? samples : garments)
    .filter((g) => g.aesthetic)
    .sort((a, b) => a.aesthetic.localeCompare(b.aesthetic));
  const options = [...new Map(choices.map((g) => [g.aesthetic, g])).values()];
  return (
    <>
      <div className="heading">
        <h1>
          Style <i>portrait</i>
        </h1>
      </div>
      {answers.length < 8 ? (
        <>
          <h2>
            {answers.length + 1} / 8 · {questions[answers.length]}
          </h2>
          <p>Choose a detail you would build this look around.</p>
          <div className="gallery">
            {Array.from(
              { length: Math.min(4, options.length) },
              (_, i) =>
                options[(answers.length * 3 + page + i) % options.length],
            ).map((g) => (
              <button
                key={g._id}
                className="piece"
                onClick={() =>
                  set([...answers, { piece: g._id, tag: g.aesthetic }])
                }
              >
                <span className="photo">
                  <CollectionPhoto src={src(g)} alt={g.name} />
                </span>
                {g.aesthetic}
              </button>
            ))}
          </div>
          <button
            onClick={() =>
              next(page + Math.min(4, Math.max(1, options.length - 1)))
            }
          >
            Show different pieces
          </button>
          {!options.length && <p>Add garments with aesthetic tags first.</p>}
        </>
      ) : (
        <button
          className="primary"
          onClick={async () => {
            if (await write("Style portrait", { answers, date: dayKey() }))
              set([]);
          }}
        >
          Reveal my style
        </button>
      )}
      {answers.length > 0 && (
        <button onClick={() => set(answers.slice(0, -1))}>Back</button>
      )}
      <h2>Portrait history</h2>
      {rows.map((row) => (
        <section className="brief" key={row._id}>
          <h2>
            {row.name} · {row.payload.date}
          </h2>
          {[...new Set(row.payload.tags)].map((s) => (
            <p key={s}>
              {s} · {row.payload.tags.filter((t) => t === s).length * 12.5}%
            </p>
          ))}
          {row.payload.answers && (
            <details>
              <summary>Your answers</summary>
              {row.payload.answers.map(({ piece, tag }, i) => (
                <p key={i}>
                  {questions[i]} ·{" "}
                  {garments.find((g) => g._id === piece)?.name ||
                    "Removed piece"}{" "}
                  · {tag}
                </p>
              ))}
            </details>
          )}
          <div className="line">
            <Link to={"/dress?style=" + encodeURIComponent(row.name)}>
              Style this preference
            </Link>
            <button onClick={() => remove(row._id)}>Remove</button>
          </div>
        </section>
      ))}
    </>
  );
}

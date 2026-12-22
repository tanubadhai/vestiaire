import React, { useState } from "react";
import { Link, NavLink, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowLeft, Download } from "lucide-react";
import { useData, src, api } from "./workspace";
import { dayKey } from "./Home";
import { usePersonal } from "./Taste";
import { Board } from "./Studio";
import { editUrl } from "./FashionEdit";
import { edits } from "./edits";
import { layout, ready } from "./stylist";
import { vector } from "./recommendations";
import {
  transactions,
  summary,
  tally,
  clusters,
  owned,
  snapshot,
} from "./signals";
import { CollectionPhoto } from "./CollectionPhoto";
import { swatch } from "./shades";
import "./portrait.css";

export function Chapters() {
  return (
    <div className="chapters">
      {[
        ["/lab", "Style lab"],
        ["/dna", "Style DNA"],
        ["/report", "Wardrobe Wrapped"],
        ["/value", "Cost per wear"],
        ["/boutique", "Boutique"],
        ["/swipe", "Swipe"],
        ["/insights", "Insights"],
      ].map(([url, label]) => (
        <NavLink key={url} to={url}>
          {label}
        </NavLink>
      ))}
    </div>
  );
}
function Head({ title, accent, children }) {
  return (
    <>
      <Chapters />
      <div className="stylistHeading">
        <div>
          <small>Vestiaire / Personal edition</small>
          <h1>
            {title} <i>{accent}</i>
          </h1>
        </div>
        {children}
      </div>
    </>
  );
}
function ranks(values) {
  const sum = values.reduce((s, [, n]) => s + n, 0);
  return values.slice(0, 5).map(([name, n]) => (
    <div className="rankLine" key={name}>
      <span>{name}</span>
      <div>
        <div style={{ width: (100 * n) / sum + "%" }} />
      </div>
      <span>{Math.round((100 * n) / sum)}%</span>
    </div>
  ));
}
function Look({ row }) {
  return row ? (
    <Link className="portraitLook" to={editUrl(row.edit)}>
      <Board items={layout(row.pieces)} background="Paper" />
      <span>{row.edit.name} ↗</span>
    </Link>
  ) : null;
}
export function DNA() {
  const data = useData(),
    { visible, model } = usePersonal();
  const pins = new Set((data.preferences.pins || []).map((p) => p.name));
  // Personal history survives temporary unavailability, e.g. a garment in laundry.
  const assets = new Map(data.garments.map((g) => [g.asset, g]));
  const liked = edits.filter(
    (edit) =>
      !model.hidden.has(edit.name) &&
      (model.liked.has(edit.name) || pins.has(edit.name)),
  );
  const samples = liked.map((edit) => {
    const pieces = edit.ids
      .map((id) => assets.get("/retail/" + id + ".webp"))
      .filter(Boolean);
    return {
      v: vector(pieces, edit.style, edit.occasion),
      pieces,
      style: edit.style,
      occasion: edit.occasion,
    };
  });
  for (const { pieces, style } of transactions(
    data.garments,
    data.notes,
    dayKey(),
    data.outfits,
  )) {
    samples.push({ v: vector(pieces, style), style, pieces });
  }
  const styles = tally(samples.map((s) => s.style)),
    groups = clusters(samples);
  const [main] = styles[0] || [];
  const suggestion =
    visible.find((r) => !liked.includes(r.edit) && r.edit.style === main) ||
    visible.find((r) => !liked.includes(r.edit)) ||
    visible[0];
  return (
    <section>
      <Head title="Style" accent="DNA">
        <Link className="primary" to="/swipe">
          Rate looks <ArrowRight size={16} />
        </Link>
      </Head>
      <div className="portraitHero">
        <div>
          <small>
            {liked.length} liked or pinned{" "}
            {liked.length === 1 ? "look" : "looks"} ·{" "}
            {samples.length - liked.length} diary{" "}
            {samples.length - liked.length === 1 ? "entry" : "entries"}
          </small>
          <h2>{main || "Find your signature"}</h2>
          <p>
            {main
              ? "Each liked or pinned look counts once, plus one vote for each diary entry. When a look has no style, we use its garment tags."
              : "Like or pin a few outfits, or log what you wear. Your personal mix will appear here."}
          </p>
          {ranks(styles)}
          <div className="actions">
            <Link to="/discover">More for you →</Link>
            <Link to="/journal">Wear diary →</Link>
          </div>
        </div>
        <Look row={suggestion} />
      </div>
      <div className="portraitSection">
        <h2>Style over time</h2>
        {[
          ...new Set(
            data.notes
              .filter((n) => n.kind === "wear" && n.payload.date <= dayKey())
              .map((n) => n.payload.date.slice(0, 7)),
          ),
        ]
          .sort()
          .reverse()
          .slice(0, 6)
          .map((month) => {
            const s = summary(
              transactions(data.garments, data.notes, dayKey(), data.outfits),
              month,
            );
            return (
              <div className="line" key={month}>
                {month}
                <meter
                  aria-label={month + " top style share"}
                  max={s.looks || 1}
                  value={s.styles[0]?.[1] || 0}
                />
                {s.styles[0]?.[0] || "Mixed"} · {s.colours[0]?.[0]}
              </div>
            );
          })}
        <Link to="/report">Explore your monthly stories →</Link>
        <h2>Style families</h2>
        {groups.length ? (
          <>
            <p>
              Looks grouped by their colours, garment types, styles and
              occasions using K-means.
            </p>
            <div className="familyGrid">
              {groups.map((group, i) => {
                const colours = tally(
                  group.flatMap((s) => s.pieces.map((g) => g.colour)),
                );
                return (
                  <article key={i}>
                    <small>
                      0{i + 1} / {group.length} looks
                    </small>
                    <h3>
                      {tally(group.map((s) => s.style))[0]?.[0] || "Mixed"}
                    </h3>
                    <div className="paletteBand">
                      {colours.slice(0, 4).map(([c]) => (
                        <Link
                          key={c}
                          title={c}
                          aria-label={c}
                          style={{ backgroundColor: swatch(c) }}
                          to={"/boutique?colour=" + encodeURIComponent(c)}
                        />
                      ))}
                    </div>
                    <p>
                      {colours
                        .slice(0, 4)
                        .map(([c]) => c)
                        .join(" · ")}
                    </p>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <p>
            Choose or log {6 - samples.length} more{" "}
            {samples.length === 5 ? "look" : "looks"} to unlock grouping by
            colour and style.
          </p>
        )}
        <p>
          {model.predict
            ? "Your likes and dislikes are also training a personal ranking model in this browser."
            : "Rate at least three likes and three dislikes without a specific reason to unlock predictive ranking."}{" "}
          {model.rules.size} recurring pairs currently influence your
          suggestions.
        </p>
      </div>
    </section>
  );
}
function Export({ events }) {
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(snapshot(events))], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "vestiaire-diary.json";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <details className="portraitSection">
      <summary>My data · offline analysis</summary>
      <p>
        Export the full diary as dates, categories and numbered pieces for local
        analysis. No login details, images, prices or names are included. Keep
        the file private.
      </p>
      <button className="outline" disabled={!events.length} onClick={download}>
        <Download size={16} /> Export diary JSON
      </button>
    </details>
  );
}
function History({ today, month, onPick }) {
  const { user } = useData();
  const [history, set] = useState([]);
  React.useEffect(() => {
    let active = true;
    api("analytics/months?through=" + today, "GET", undefined, user.id)
      .then((rows) => {
        if (active && Array.isArray(rows)) set(rows);
      })
      .catch(() => {
        if (active) set(null);
      });
    return () => {
      active = false;
    };
  }, [user.id, today]);
  if (!history)
    return <p>Monthly history unavailable. Use the month picker above.</p>;
  if (!history.length) return null;
  return (
    <section className="portraitSection">
      <h2>Diary archive</h2>
      <p>Choose a month to revisit its highlights.</p>
      {history.map((row) => (
        <button
          className="archiveLine"
          key={row.month}
          aria-pressed={row.month === month}
          onClick={() => {
            onPick(row.month);
            window.scrollTo(0, 0);
          }}
        >
          <span>{row.month}</span>
          <meter min={0} max={31} value={row.days} aria-label="Days logged" />
          <span>
            {row.days} {row.days === 1 ? "day" : "days"} · {row.looks}{" "}
            {row.looks === 1 ? "look" : "looks"}
          </span>
        </button>
      ))}
    </section>
  );
}
function DiaryMap({ events, month }) {
  const [date, select] = useState("");
  const rows = events.filter((e) => e.date === date);
  const [year, m] = month.split("-").map(Number);
  const counts = new Map(tally(events.map((e) => e.date)));
  return (
    <section className="portraitSection">
      <h2>Days in dress</h2>
      <div className="timeline">
        {Array.from({ length: new Date(year, m, 0).getDate() }, (_, i) => {
          const key = month + "-" + String(i + 1).padStart(2, "0");
          return (
            <button
              key={key}
              data-worn={counts.has(key)}
              aria-label={key + " · " + (counts.get(key) || 0) + " looks"}
              onClick={() => select(key)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <p aria-live="polite">
        {!date
          ? "Pick a day to revisit your looks."
          : rows.length
            ? rows
                .map((e) =>
                  [e.style, ...e.pieces.map((p) => p.name)].join(" · "),
                )
                .join(" / ")
            : "No looks logged on " + date}
      </p>
    </section>
  );
}
export function Wrapped() {
  const { garments, notes, outfits } = useData(),
    today = dayKey();
  const [month, pick] = useState(today.slice(0, 7)),
    [index, select] = useState(0);
  const events = transactions(garments, notes, today, outfits),
    s = summary(events, month);
  const [star, count] = s.items[0] || [];
  const pages = [
    [
      "On repeat",
      star?.name,
      "Your most worn piece appeared in " +
        count +
        (count === 1 ? " diary entry." : " diary entries."),
    ],
    [
      "Your palette",
      s.colours[0]?.[0],
      "Colour share across all logged pieces.",
    ],
    [
      "Your signature",
      s.styles[0]?.[0] || "Eclectic",
      "You reached for " + s.repeated + " pieces more than once this month.",
    ],
  ];
  const [label, title, text] = pages[index];
  const photo =
    index === 1
      ? s.items.find(([g]) => g.colour === title)?.[0]
      : index === 2
        ? events.find((e) => e.date.startsWith(month) && e.style === title)
            ?.pieces[0]
        : star;
  return (
    <section>
      <Head title="Wardrobe" accent="Wrapped">
        <input
          aria-label="Report month"
          type="month"
          value={month}
          max={today.slice(0, 7)}
          onChange={(e) => {
            if (e.target.value) pick(e.target.value);
            select(0);
          }}
        />
      </Head>
      <div className="portraitHero wrapped" key={month + index}>
        <div aria-live="polite">
          <small>
            {month} / {s.days} {s.days === 1 ? "day" : "days"} · {s.looks}{" "}
            {s.looks === 1 ? "look" : "looks"} · {s.items.length}{" "}
            {s.items.length === 1 ? "piece" : "pieces"}
          </small>
          <h2>{star ? title : "An open page"}</h2>
          <p>
            {star
              ? label + " · " + text
              : "Record your first look for this month to see your personalised recap."}
          </p>
          {star && index === 1 && ranks(s.colours)}
          {star && index === 2 && ranks(s.styles)}
          {star && (
            <div className="pageTurns">
              <button
                aria-label="Previous story"
                onClick={() => select((index + 2) % 3)}
              >
                <ArrowLeft />
              </button>
              0{index + 1} / 03
              <button
                aria-label="Next story"
                onClick={() => select((index + 1) % 3)}
              >
                <ArrowRight />
              </button>
            </div>
          )}
          <Link to="/journal">Log a wear →</Link>{" "}
          <button className="outline" onClick={() => window.print()}>
            Print story / PDF
          </button>
        </div>
        {star && (
          <div className="portraitLook">
            <Board
              items={[
                {
                  garment: (photo || star)._id,
                  x: 50,
                  y: 50,
                  size: 78,
                  angle: -5,
                },
              ]}
              background="Paper"
            />
            {ready(photo || star) && (
              <Link to={"/dress?pin=" + (photo || star)._id}>
                Restyle this piece →
              </Link>
            )}
          </div>
        )}
      </div>
      <DiaryMap key={month} events={events} month={month} />
      <History
        month={month}
        today={today}
        onPick={(v) => {
          pick(v);
          select(0);
        }}
      />
      <Export events={events} />
    </section>
  );
}
export function Value() {
  const { garments, notes } = useData(),
    events = transactions(garments, notes, dayKey()),
    counts = new Map(summary(events).items);
  const [order, sort] = useState("Lowest cost"),
    [query, search] = useState("");
  const mine = garments.filter(owned);
  const priced = mine.filter((g) => g.price != null);
  const list = mine
    .map((g) => ({
      g,
      n: counts.get(g) || 0,
      cpw: g.price != null && counts.has(g) ? g.price / counts.get(g) : null,
    }))
    .filter(({ g }) => g.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) =>
      order === "Most worn"
        ? b.n - a.n
        : order === "Least worn"
          ? a.n - b.n
          : a.cpw == null
            ? Number(b.cpw != null)
            : b.cpw == null
              ? -1
              : (a.cpw - b.cpw) * (order === "Lowest cost" ? 1 : -1),
    );
  const rupees = (n) =>
    "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return (
    <section>
      <Head title="Cost per" accent="wear">
        <Link to="/wardrobe">Edit your pieces →</Link>
      </Head>
      <div className="valueStats">
        {[
          [mine.length, "Owned pieces"],
          [mine.filter((g) => counts.has(g)).length, "Worn at least once"],
          [
            rupees(priced.reduce((s, g) => s + g.price, 0)),
            "Across " + priced.length + " priced pieces",
          ],
        ].map(([n, k]) => (
          <div key={k}>
            <h2>{n}</h2>
            <small>{k}</small>
          </div>
        ))}
      </div>
      <p>
        Uploads count as yours by default. Open a piece in Wardrobe to mark
        ownership and set its purchase price. Each diary entry counts as one
        wear.
      </p>
      <div className="filters">
        <input
          type="search"
          aria-label="Owned pieces"
          placeholder="Find a piece"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Sort owned pieces"
          value={order}
          onChange={(e) => sort(e.target.value)}
        >
          {["Lowest cost", "Highest cost", "Most worn", "Least worn"].map(
            (k) => (
              <option key={k}>{k}</option>
            ),
          )}
        </select>
      </div>
      {list.map(({ g, n, cpw }) => (
        <div key={g._id} className="valueRow">
          <CollectionPhoto src={src(g)} alt="" />
          <div>
            {g.name}
            <small>
              {n} wears · {g.price == null ? "No price" : rupees(g.price)}
            </small>
          </div>
          <span>{cpw == null ? "—" : rupees(cpw) + " / wear"}</span>
        </div>
      ))}
      {!list.length && <p>No matching owned pieces.</p>}
      <Export events={events} />
    </section>
  );
}
const collections = {
  Spring: {
    styles: ["Soft Girl", "Coquette", "Balletcore", "Dior-inspired"],
    detail: "Soft petals, light layers and bows",
  },
  Summer: {
    styles: ["Coastal", "Clean Girl", "Modern Indo-Western"],
    detail: "Airy separates, woven bags and open shoes",
  },
  Autumn: {
    styles: ["Dark Academia", "Old Money", "Campus prep", "Office Siren"],
    detail: "Rich checks and structured tailoring",
  },
  Winter: {
    styles: ["Korean Minimalism", "Streetwear", "Quiet luxury"],
    detail: "Textured knits, denim and outerwear",
  },
};
export function Boutique() {
  const { visible } = usePersonal();
  const [q, query] = useSearchParams();
  const season = Object.hasOwn(collections, q.get("season"))
      ? q.get("season")
      : "All",
    colour = q.get("colour") || "";
  const set = (key, value) => {
    const next = new URLSearchParams(q);
    if (value) next.set(key, value);
    else next.delete(key);
    query(next, { replace: true });
  };
  const choices = visible.filter(({ pieces, edit }) => {
    const clothes = pieces.slice(0, 4).filter(Boolean);
    const winter = clothes.some(
      (g) =>
        g.season === "Winter" || /hoodie|coat\b|sweater|knit/i.test(g.name),
    );
    if (season === "Winter")
      return (
        winter ||
        Boolean(
          pieces[3] && pieces[1] && /jeans|trousers/i.test(pieces[1].name),
        )
      );
    if (season === "Summer" && (winter || pieces[3])) return false;
    if (season === "Spring" && winter) return false;
    return (
      season === "All" ||
      collections[season].styles.includes(edit.style) ||
      clothes.some((g) => g.season === season)
    );
  });
  const colours = tally(
    choices.flatMap((r) => [
      ...new Set(r.pieces.filter(Boolean).map((g) => g.colour)),
    ]),
  );
  const matches = choices.filter(
    (r) => !colour || r.pieces.some((g) => g?.colour === colour),
  );
  const related = tally(
    matches.flatMap((r) => [
      ...new Set(
        r.pieces.filter((g) => g && g.colour !== colour).map((g) => g.colour),
      ),
    ]),
  );
  return (
    <section>
      <Head title="The" accent="boutique">
        <p>
          {collections[season]?.detail ||
            "Browse seasonal edits and choose a colour to find combinations from your ready looks."}
        </p>
      </Head>
      <div className="seasonBar">
        {["All", ...Object.keys(collections)].map((k) => (
          <button
            key={k}
            aria-pressed={k === season}
            onClick={() => set("season", k)}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="colourShelf">
        {colours.map(([c, n]) => (
          <button
            key={c}
            aria-pressed={c === colour}
            onClick={() => set("colour", colour === c ? "" : c)}
          >
            <span style={{ backgroundColor: swatch(c) }} />
            {c} · {n}
          </button>
        ))}
      </div>
      <div className="editBar">
        <p aria-live="polite">
          {matches.length} looks {colour && "with " + colour}
          {colour && related.length > 0
            ? " · Often paired with " +
              related
                .slice(0, 3)
                .map(([c]) => c)
                .join(", ")
            : ""}
        </p>
        <button onClick={() => query({})}>Clear filters</button>
      </div>
      <div className="familyGrid">
        {matches.map((r) => (
          <Look key={r.edit.name} row={r} />
        ))}
      </div>
      {!matches.length && (
        <p>
          Try another colour or check hidden looks in{" "}
          <Link to="/discover">For you</Link>.
        </p>
      )}
    </section>
  );
}
export function Swipe() {
  const { preferences, remember } = useData(),
    { rows, model } = usePersonal();
  const today = dayKey(),
    ratings = preferences.ratings || [];
  const [undo, previous] = useState(null),
    [offset, drag] = useState(0),
    touch = React.useRef(null);
  const deck = rows.filter(
    (r) => !model.liked.has(r.edit.name) && !model.hidden.has(r.edit.name),
  );
  const row = deck[0];
  function rate(vote) {
    if (!row) return;
    const name = row.edit.name;
    previous({ name, ratings });
    remember("ratings", [
      ...ratings.filter((v) => v.name !== name),
      { name, vote, date: today },
    ]);
  }
  function finish(e) {
    if (touch.current == null) return;
    const dx = e.clientX - touch.current;
    touch.current = null;
    drag(0);
    if (Math.abs(dx) > 75) rate(dx > 0 ? "like" : "dislike");
  }
  return (
    <section>
      <Head title="Quick" accent="picks">
        <Link to="/dna">See my Style DNA →</Link>
      </Head>
      <div className="portraitHero">
        <div aria-live="polite">
          <small>{deck.length} remaining</small>
          <h2>{row?.edit.name || "All caught up"}</h2>
          {row ? (
            <>
              <p>
                {row.edit.style} · {row.edit.occasion}
              </p>
              <p>
                Swipe right to like or left to dislike. Skip hides this look
                until tomorrow.
              </p>
              <div className="actions">
                <button className="outline" onClick={() => rate("dislike")}>
                  Dislike
                </button>
                <button onClick={() => rate("skip")}>Skip today</button>
                <button className="primary" onClick={() => rate("like")}>
                  Like
                </button>
              </div>
            </>
          ) : (
            <Link to="/discover">Review your choices →</Link>
          )}
          {undo && (
            <button
              onClick={() => {
                remember("ratings", undo.ratings);
                previous(null);
              }}
            >
              Undo · {undo.name}
            </button>
          )}
        </div>
        {row && (
          <div
            className="swipeBoard"
            key={row.edit.name}
            style={{
              transform:
                "translateX(" + offset + "px) rotate(" + offset / 20 + "deg)",
            }}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              touch.current = e.clientX;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (touch.current != null)
                drag(Math.min(100, Math.max(-100, e.clientX - touch.current)));
            }}
            onPointerCancel={() => {
              touch.current = null;
              drag(0);
            }}
            onPointerUp={finish}
          >
            <Board items={layout(row.pieces)} background="Paper" />
          </div>
        )}
      </div>
    </section>
  );
}

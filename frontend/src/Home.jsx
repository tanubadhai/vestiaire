import { weekly, rotation } from "./weekly";
import { why } from "./recommendations";
import { edits } from "./edits";
import { usePersonal } from "./Taste";
import { availableEdits, EditGrid, editUrl } from "./FashionEdit";
import { challenges } from "./stylist";
import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowRight,
  Moon,
  Sun,
  Compass,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { src, useData } from "./workspace";
import { Icon, Modal } from "./ui";
import { Board } from "./Studio";
export const dayKey = (d = new Date()) =>
  new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const dayNumber = () => Math.floor(Date.parse(dayKey()) / 86400000);
const pages = [
  ["/lab", "Style lab", "Buying, connections and model results"],
  ["/lookbook", "Lookbook", "Your saved outfits"],
  ["/calendar", "Calendar", "Your scheduled looks"],
  ["/insights", "Insights", "Your wardrobe in numbers"],
  ["/dna", "Style DNA", "Your personal style mix"],
  ["/boutique", "Boutique", "Explore by season and colour"],
  ["/swipe", "Quick picks", "Swipe to rate looks"],
  ["/value", "Cost per wear", "Track your own pieces"],
  ["/discover", "For you", "Pin, compare and recreate looks"],
  ["/week", "Plan a week", "Pick outfits and pack a trip"],
  ["/report", "Wardrobe Wrapped", "Your monthly edition"],
  ["/dress", "Dress me", "Build around a favourite"],
  ["/edits", "Style edit", "Designer looks and styling notes"],
  ["/challenges", "Style challenges", "Take a brief"],
  ["/quiz", "Style portrait", "Discover your preferences"],
  ["/boards", "Mood boards", "Collect images and notes"],
  ["/mirror", "Dressing room", "Compare the photographs"],
  ["/issues", "Magazine", "Publish a private edit"],
  ["/travel", "Packing lists", "Plan a trip"],
  ["/capsule", "Capsules", "Make more with less"],
  ["/journal", "Wear diary", "Track your rotation"],
  ["/wishlist", "Wishlist", "Consider a purchase"],
  ["/archive", "Fashion archive", "Explore fashion history"],
];
export function Explore() {
  const { pulse } = useData();
  const [open, toggle] = useState(false);
  return (
    <>
      <button onClick={() => toggle(true)} aria-label="Explore">
        <Compass />
        <span className="word">Explore</span>
      </button>
      {open && (
        <Modal title="Explore Vestiaire" close={() => toggle(false)}>
          <div className="directory">
            {pulse?.owner && (
              <Link to="/admin" onClick={() => toggle(false)}>
                Owner dashboard<small>Studio pulse · private analytics</small>
              </Link>
            )}
            {pages.map(([p, k, t]) => (
              <Link key={p} to={p} onClick={() => toggle(false)}>
                {k}
                <small>{t}</small>
              </Link>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
export function Theme() {
  const { preferences, remember } = useData();
  const dark = preferences?.theme === "dark";
  React.useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    return () => {
      document.documentElement.dataset.theme = "light";
    };
  }, [dark]);
  return (
    <Icon
      disabled={!preferences}
      label={dark ? "Light mode" : "Dark mode"}
      onClick={() => remember("theme", dark ? "light" : "dark")}
    >
      {dark ? <Sun /> : <Moon />}
    </Icon>
  );
}
function FirstLook() {
  const { preferences, remember } = useData();
  const [style, choose] = useState(edits[0].style);
  const [look, pick] = useState("");
  const options = edits.filter((e) => e.style === style);
  const chosen = options.find((e) => e.name === look) || options[0];
  if (preferences.pins?.length || preferences.ratings?.length) return null;
  return (
    <div className="onboard">
      <span>Start your style profile</span>
      <select
        aria-label="Choose an aesthetic"
        value={style}
        onChange={(e) => choose(e.target.value)}
      >
        {[...new Set(edits.map((e) => e.style))].sort().map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <select
        aria-label="First look"
        value={chosen.name}
        onChange={(e) => pick(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.name} value={o.name}>
            {o.name} · {o.occasion}
          </option>
        ))}
      </select>
      <Link to={editUrl(chosen)}>Preview ↗</Link>
      <button
        className="primary"
        onClick={() =>
          remember("pins", [{ name: chosen.name, board: "My inspiration" }])
        }
      >
        Pin & personalise
      </button>
    </div>
  );
}
export function Home() {
  const data = useData();
  const { garments, outfits, plans, user } = data;
  const [index, move] = useState(0);
  const today = dayKey();
  const planned = plans.find((p) => p.date === today);
  const available = garments.filter((g) => !g.state || g.state === "Ready");
  const rotated = outfits.filter((o) =>
    o.items.every((l) => available.some((g) => g._id === l.garment)),
  );
  const { visible, model } = usePersonal();
  const byName = new Map(availableEdits(garments).map((o) => [o.name, o]));
  const week = weekly(data, today);
  const ranked = rotation(visible, week);
  const curated = ranked.map((r) => byName.get(r.edit.name)).filter(Boolean);
  const eligible = rotated.filter(
    (o) => !model.hidden.has(o.name) || planned?.outfit === o._id,
  );
  const options = curated.length ? [...curated, ...eligible] : eligible;
  const offset = options.findIndex((o) => planned && o._id === planned.outfit);
  const daily =
    options[
      (index + (offset >= 0 ? offset : 0) + options.length * 1000) %
        options.length
    ];
  const reason = daily?.ids && ranked.find((r) => r.edit.name === daily.name);
  const recent = [...outfits]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 3);
  const hidden = available.filter(
    (g) => !outfits.some((o) => o.items.some((l) => l.garment === g._id)),
  );
  const date = new Date();
  return (
    <div className="home">
      <div className="dateline">
        <span>
          {date.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </span>
        <span>The art of getting dressed</span>
        <Link to="/wardrobe">
          {garments.length} pieces <ArrowUpRight />
        </Link>
      </div>
      <div className="editStrip">
        {data.pulse?.owner && <Link to="/admin">Owner dashboard ↗</Link>}
        <Link to="/edits">Browse {edits.length} looks</Link>
        <Link to="/swipe">Train my feed</Link>
        <Link to="/lab">Style lab ↗</Link>
        <Link to="/week">Plan my week</Link>
        <Link to="/report">My Wrapped</Link>
      </div>
      <FirstLook />
      <section className="cover">
        <div className="lede">
          <p>
            Good{" "}
            {date.getHours() < 12
              ? "morning"
              : date.getHours() < 17
                ? "afternoon"
                : "evening"}
            , {user.name.split(/\s+/)[0]}.
          </p>
          <h1>
            The daily
            <br />
            <i>edit</i>
            <svg viewBox="0 0 200 60" aria-hidden="true">
              <path
                d="M5 44Q97 4 194 9Q65 23 22 55"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
          </h1>
          <p>
            {daily ? daily.name : "Start your collection"}
            {daily?.occasion && "   /   " + daily.occasion}
          </p>
          {reason && <small>{why(reason, model)}</small>}
          <div className="actions">
            <Link
              className="primary"
              to={
                daily?.ids
                  ? editUrl(daily)
                  : daily
                    ? "/dress?look=" + daily._id
                    : "/wardrobe"
              }
            >
              {daily ? "Restyle this look" : "Open wardrobe"} <ArrowUpRight />
            </Link>
            <Link to="/dress">
              Dress me <ArrowRight />
            </Link>
          </div>
        </div>
        <div className="spread">
          {daily ? (
            <div className="montage" key={daily._id || daily.name}>
              <Board items={daily.items} />
            </div>
          ) : (
            <h2>Your first flat lay</h2>
          )}
          {options.length > 1 && (
            <div className="pager">
              <Icon label="Previous outfit" onClick={() => move(index - 1)}>
                <ChevronLeft />
              </Icon>
              {options.indexOf(daily) + 1} / {options.length}
              <Icon label="Next outfit" onClick={() => move(index + 1)}>
                <ChevronRight />
              </Icon>
            </div>
          )}
        </div>
      </section>
      <section className="weeklyBrief" aria-label="Personal weekly report">
        <div>
          <small>YOUR LAST 7 DAYS</small>
          <h2>{week.style || "Your weekly edit"}</h2>
          {week.stats.looks ? (
            <p>
              {week.stats.looks} looks logged across {week.stats.days}{" "}
              {week.stats.days === 1 ? "day" : "days"} · {week.previous.looks}{" "}
              looks the week before.{" "}
              {week.palette.length > 0 &&
                "Most worn colours: " + week.palette.join(" and ") + "."}{" "}
              Today’s suggestions favour a fresh rotation unless you have a
              plan.
            </p>
          ) : (
            <p>
              Log what you wear to see your colours, compare weeks and give
              recently worn pieces a rest in your daily edit.
            </p>
          )}
        </div>
        <Link className="outline" to="/journal">
          Wear diary <ArrowUpRight />
        </Link>
      </section>
      <nav className="quickEdit">
        <Link to="/discover">01 · For you ↗</Link>
        <Link to="/week">02 · Plan a week ↗</Link>
        <Link to="/report">03 · Wrapped ↗</Link>
      </nav>
      <div className="editionLinks magazineLinks">
        {pages.slice(0, 3).map(([p, k, t]) => (
          <Link key={p} to={p}>
            <div>
              <i>{k}</i>
              <small>
                {p === "/challenges"
                  ? challenges[dayNumber() % challenges.length][0]
                  : t}
              </small>
            </div>
            <ArrowUpRight />
          </Link>
        ))}
      </div>
      {curated.length > 0 && (
        <>
          <div className="line">
            <h2>The style edit</h2>
            <Link to="/edits">
              All {curated.length} looks <ArrowRight />
            </Link>
          </div>
          <EditGrid looks={curated.slice(1, 4)} />
        </>
      )}
      {recent.length > 0 && (
        <>
          <div className="line">
            <h2>Recently styled</h2>
            <Link to="/lookbook">
              Lookbook <ArrowRight />
            </Link>
          </div>
          <section className="looks">
            {recent.map((o) => (
              <Link className="stack" key={o._id} to={"/studio/" + o._id}>
                <Board items={o.items} />
                {o.name}
              </Link>
            ))}
          </section>
        </>
      )}
      {hidden.length > 0 && (
        <>
          <h2>Yet to style</h2>
          <div className="rail">
            {Array.from(
              { length: Math.min(hidden.length, 10) },
              (_, i) => hidden[(i + dayNumber()) % hidden.length],
            ).map((g) => (
              <Link className="stack" to={"/dress?pin=" + g._id} key={g._id}>
                <img src={src(g)} alt="" />
                {g.name}
              </Link>
            ))}
          </div>
        </>
      )}
      <h2>Explore the studio</h2>
      <div className="directory">
        {pages.map(([p, k, t]) => (
          <Link key={p} to={p}>
            {k}
            <small>{t}</small>
          </Link>
        ))}
      </div>
    </div>
  );
}

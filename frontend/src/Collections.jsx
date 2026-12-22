import { Publish } from "./Security";
import { download } from "./media";
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Heart, ChevronLeft, ChevronRight } from "lucide-react";
import { useData } from "./workspace";
import { Board } from "./Studio";
import { HeartButton, Filter, Modal } from "./ui";
export function Lookbook() {
  const { outfits, save, garments } = useData();
  const [id, open] = useState(),
    [fav, toggle] = useState(false),
    [occasion, choose] = useState(""),
    [aesthetic, pick] = useState(""),
    [error, warn] = useState("");
  const [compare, pair] = useState([]);
  const look = outfits.find((o) => o._id === id);
  const rows = outfits.filter(
    (o) =>
      (!fav || o.favorite) &&
      (!occasion || occasion === o.occasion) &&
      (!aesthetic || aesthetic === o.aesthetic),
  );
  return (
    <>
      <div className="heading">
        <h1>
          My <i>Lookbook</i>
        </h1>
        <Link className="primary" to="/studio">
          <Plus /> New look
        </Link>
      </div>
      <div className="filters">
        {outfits.length >= 2 && (
          <button
            className="outline"
            onClick={() =>
              pair(compare.length ? [] : outfits.slice(0, 2).map((o) => o._id))
            }
          >
            {compare.length ? "Close comparison" : "Compare looks"}
          </button>
        )}
        <Filter
          rows={outfits}
          field="occasion"
          value={occasion}
          change={choose}
        />
        <Filter
          rows={outfits}
          field="aesthetic"
          value={aesthetic}
          change={pick}
        />
        <button aria-pressed={fav} onClick={() => toggle(!fav)}>
          <Heart fill={fav ? "currentColor" : "none"} /> Favourites
        </button>
      </div>
      {compare.length > 0 && (
        <section className="duo brief">
          {compare.map((v, i) => {
            const o = outfits.find((o) => o._id === v);
            return (
              <div key={i}>
                <select
                  aria-label={"Look " + (i + 1)}
                  value={v}
                  onChange={(e) =>
                    pair(compare.map((x, j) => (i === j ? e.target.value : x)))
                  }
                >
                  {outfits.map((o) => (
                    <option value={o._id} key={o._id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                {o && (
                  <>
                    <Board background={o.background} items={o.items} />
                    <Link to={"/dress?look=" + v}>Remix {o.name}</Link>
                  </>
                )}
              </div>
            );
          })}
        </section>
      )}
      <section className="looks">
        {rows.map((o) => (
          <article key={o._id}>
            <Board background={o.background} items={o.items} />
            <button
              className="open"
              onClick={() => {
                warn("");
                open(o._id);
              }}
            >
              {o.name}
            </button>
            <small>
              {[o.occasion, o.aesthetic].filter(Boolean).join(" · ")}
            </small>
            <HeartButton row={o} kind="outfits" />
          </article>
        ))}
      </section>
      {!rows.length && (
        <h2 className="empty">
          {outfits.length
            ? "No matching looks"
            : "Your first look starts in the studio."}
        </h2>
      )}
      {look && (
        <Modal title={look.name} close={() => open()}>
          <Board background={look.background} items={look.items} />
          <Publish look={look} />
          <div className="filters">
            <button
              onClick={() =>
                download(look.items, garments, look.background, look.name, warn)
              }
            >
              Export PNG
            </button>
            <Link to={"/journal?look=" + id}>Log wear</Link>
            <Link to="/mirror" state={{ draft: look }}>
              Compare photos
            </Link>
          </div>
          <p>
            {look.occasion} · {look.aesthetic}
          </p>
          <p>{look.notes}</p>
          {error && <p role="alert">{error}</p>}
          <div className="line">
            <button
              onClick={() => {
                if (confirm("Delete this look?"))
                  save("outfits", id, null, "DELETE")
                    .then(() => pair([]))
                    .catch((e) => warn(e.message));
              }}
            >
              Delete look
            </button>
            <Link to={"/dress?look=" + id}>Remix</Link>
            <Link
              to="/studio"
              state={{
                draft: { ...look, _id: undefined, name: look.name + " II" },
              }}
            >
              Duplicate
            </Link>
            <Link className="primary" to={"/studio/" + id}>
              Edit look
            </Link>
          </div>
        </Modal>
      )}
    </>
  );
}
export function Calendar() {
  const { plans, outfits, save, warn } = useData();
  const [date, choose] = useState(() => {
    const d = new Date();
    return new Date(d - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  });
  const month = date.slice(0, 7);
  const start = new Date(month + "-01T12:00:00");
  function move(delta) {
    start.setMonth(start.getMonth() + delta);
    choose(
      start.getFullYear() +
        "-" +
        String(start.getMonth() + 1).padStart(2, "0") +
        "-01",
    );
  }
  const plan = plans.find((p) => p.date === date);
  return (
    <>
      <div className="heading">
        <h1>
          Outfit <i>Calendar</i>
        </h1>
        <Link to="/week">Plan a week →</Link>
      </div>
      <div className="planner">
        <div>
          <div className="line">
            <button aria-label="Previous month" onClick={() => move(-1)}>
              <ChevronLeft />
            </button>
            <h2>
              {start.toLocaleString("en-GB", {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <button aria-label="Next month" onClick={() => move(1)}>
              <ChevronRight />
            </button>
          </div>
          <div className="month">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <small key={day}>{day}</small>
            ))}
            {Array.from(
              {
                length: new Date(
                  start.getFullYear(),
                  start.getMonth() + 1,
                  0,
                ).getDate(),
              },
              (_, i) => {
                const day = month + "-" + String(i + 1).padStart(2, "0");
                const scheduled = plans.find((p) => p.date === day);
                const name = outfits.find(
                  (o) => o._id === scheduled?.outfit,
                )?.name;
                return (
                  <button
                    key={day}
                    title={name}
                    aria-label={day + (name ? " " + name : "")}
                    aria-pressed={date === day}
                    style={{
                      gridColumn:
                        i === 0 ? ((start.getDay() + 6) % 7) + 1 : undefined,
                    }}
                    onClick={() => choose(day)}
                  >
                    {i + 1}
                    {scheduled && <span />}
                  </button>
                );
              },
            )}
          </div>
        </div>
        <div>
          <h2>
            {new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </h2>
          <div className="filters">
            <input
              aria-label="Date"
              type="date"
              value={date}
              min="1000-01-01"
              max="9999-12-31"
              onChange={(e) => {
                if (e.target.value && e.target.validity.valid)
                  choose(e.target.value);
              }}
            />
            <select
              aria-label="Plan look"
              disabled={!date}
              value={plan?.outfit || ""}
              onChange={(e) =>
                save(
                  "plans",
                  plan?._id,
                  { date, outfit: e.target.value },
                  !e.target.value ? "DELETE" : undefined,
                ).catch((e) => warn(e.message))
              }
            >
              <option value="">{plan ? "Clear date" : "Choose a look"}</option>
              {outfits.map((o) => (
                <option key={o._id} value={o._id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
          {!plan && (
            <p>
              {outfits.length
                ? "Choose a date and a look to plan ahead."
                : "Save a look in the studio first."}
            </p>
          )}
          <div className="planned">
            {plans
              .filter((p) => p.date === date)
              .map((p) => {
                const o = outfits.find((o) => o._id === p.outfit);
                return (
                  <article key={p._id}>
                    <Board background={o.background} items={o.items} />
                    <div className="line">
                      <Link to={"/studio/" + o._id}>{o.name}</Link>
                      <button
                        onClick={() =>
                          save("plans", p._id, null, "DELETE").catch((e) =>
                            warn(e.message),
                          )
                        }
                      >
                        Clear date
                      </button>
                    </div>
                  </article>
                );
              })}
          </div>
        </div>
      </div>
    </>
  );
}

import { packed } from "./lab";
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useData, useNotes } from "./workspace";
import { usePersonal } from "./Taste";
import { dayKey } from "./Home";
import { Board } from "./Studio";
import { layout, ready } from "./stylist";
import { dates, schedule } from "./planning";
export function Week() {
  const data = useData(),
    { save, warn, outfits } = data,
    { visible, model } = usePersonal(),
    { write } = useNotes("trip");
  const [start, choose] = useState(dayKey()),
    [weather, forecast] = useState("Mild"),
    [travel, mode] = useState(false),
    [occasions, change] = useState({}),
    [locked, lock] = useState({}),
    [round, shuffle] = useState(0),
    [busy, setBusy] = useState(false),
    [message, notify] = useState("");
  const [kg, setKg] = useState(7);
  const days = dates(start, travel ? 3 : 7);
  const saved = outfits.filter(
    (o) =>
      !model.hidden.has(o.name) || data.plans.some((p) => p.outfit === o._id),
  );
  const plan = schedule({
    ...data,
    outfits,
    hidden: model.hidden,
    rows: visible,
    days,
    weather,
    travel,
    capacity: kg * 1000,
    occasions,
    locked,
    round,
  });
  const bag = packed(plan.map((d) => d.row));
  const choices = [
    ...new Set(
      [
        ...visible.map((r) => r.edit.occasion),
        ...saved.map((o) => o.occasion),
      ].filter(Boolean),
    ),
  ].sort();
  const open = plan.filter((d) => !d.booked && d.row);
  async function apply() {
    setBusy(true);
    notify("");
    try {
      const ids = [],
        pieces = new Set();
      for (const { date, row, booked } of plan) {
        if (!row) continue;
        const items = row.outfit?.items || layout(row.pieces);
        const same = outfits.find(
          (o) =>
            o.items.length === items.length &&
            items.every((i) => o.items.some((j) => j.garment === i.garment)),
        );
        const look =
          row.outfit ||
          same ||
          (await save("outfits", null, {
            items,
            name: row.edit.name,
            occasion: row.edit.occasion,
            aesthetic: row.edit.style,
          }));
        ids.push(look._id);
        items.forEach((i) => pieces.add(i.garment));
        if (!booked) await save("plans", null, { date, outfit: look._id });
      }
      if (
        travel &&
        !(await write("Weekend away · " + start, {
          date: start,
          end: days.at(-1),
          outfits: [...new Set(ids)],
          garments: [...pieces],
          tags: [weather, "Mixed", String(kg)],
          checked: [],
        }))
      )
        return;
      notify(
        travel
          ? "Packing list saved in Travel."
          : "Your looks are on the calendar.",
      );
    } catch (e) {
      warn(e.message + " Check the calendar for dates already saved.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="discovery">
      <div className="stylistHeading">
        <div>
          <small>02 / The planner</small>
          <h1>
            A week <i>ahead</i>
          </h1>
        </div>
        <p>
          Choose the expected weather and set an occasion for each day. Existing
          bookings stay in place. New suggestions use ready pieces only.
        </p>
      </div>
      <fieldset disabled={busy} className="weekControls">
        <div className="filters">
          <input
            type="date"
            aria-label="Start date"
            value={start}
            onChange={(e) => {
              choose(e.target.value);
              notify("");
            }}
          />
          <select
            aria-label="Plan length"
            value={Number(travel)}
            onChange={(e) => {
              mode(e.target.value === "1");
              notify("");
            }}
          >
            <option value="0">Seven days</option>
            <option value="1">Three-day trip</option>
          </select>
          <select
            aria-label="Weather preference"
            value={weather}
            onChange={(e) => forecast(e.target.value)}
          >
            {["Mild", "Hot", "Cold", "Rain"].map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
          <button className="outline" onClick={() => shuffle(round + 1)}>
            Remix unlocked
          </button>
        </div>
        {travel && (
          <p className="fitNote">
            <label>
              Luggage limit{" "}
              <select value={kg} onChange={(e) => setKg(+e.target.value)}>
                {[3, 5, 7, 10, 15, 20].map((k) => (
                  <option key={k} value={k}>
                    {k} kg
                  </option>
                ))}
              </select>
            </label>{" "}
            · {(bag.total / 1000).toFixed(2)} kg of clothing · {bag.estimated}{" "}
            weights estimated.{" "}
            {bag.total > kg * 1000 ? "Fixed looks exceed the limit." : ""}
          </p>
        )}
        <div className="weekGrid">
          {plan.map(({ row, date, booked, id }) => (
            <article key={date}>
              <h3>
                {new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </h3>
              {!booked && (
                <select
                  aria-label={"Occasion " + date}
                  disabled={!!locked[date]}
                  value={occasions[date] || ""}
                  onChange={(e) =>
                    change({ ...occasions, [date]: e.target.value })
                  }
                >
                  <option value="">Any occasion</option>
                  {choices.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              )}
              {row ? (
                <>
                  <Board
                    items={row.outfit?.items || layout(row.pieces)}
                    background="Paper"
                  />
                  <p>{row.outfit?.name || row.edit?.name}</p>
                  {booked ? (
                    <small>
                      On calendar{" "}
                      {row.pieces.some((g) => g && !ready(g)) &&
                        " · Check availability"}
                    </small>
                  ) : (
                    <button
                      className="outline"
                      aria-pressed={locked[date] === id}
                      onClick={() =>
                        lock({
                          ...locked,
                          [date]: locked[date] === id ? null : id,
                        })
                      }
                    >
                      {locked[date] === id ? "Unlock" : "Lock"}
                    </button>
                  )}
                </>
              ) : (
                <p>No match. Change the occasion or add ready pieces.</p>
              )}
            </article>
          ))}
        </div>
        <div className="actions">
          <button
            className="primary"
            disabled={
              busy ||
              !days.length ||
              (travel
                ? bag.total > kg * 1000 || plan.some((d) => !d.row) || !!message
                : !open.length)
            }
            onClick={apply}
          >
            {busy
              ? "Saving…"
              : travel
                ? "Save dates and pack"
                : "Save " + open.length + " new dates"}
          </button>
          <Link to="/calendar">Calendar →</Link>
          <Link to="/travel">Travel →</Link>
        </div>
        <p role="status">{message}</p>
      </fieldset>
    </section>
  );
}

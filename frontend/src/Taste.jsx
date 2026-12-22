import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { useData } from "./workspace";
import { taste } from "./recommendations";
import { rankLooks } from "./styling";
import { dayKey } from "./Home";

export function usePersonal() {
  const data = useData(),
    today = dayKey();
  return useMemo(() => {
    const model = taste(data, today);
    const rows = rankLooks({
      pools: [data.garments],
      model,
      includeHidden: true,
    });
    return {
      model,
      rows,
      visible: rows.filter((r) => !model.hidden.has(r.edit.name)),
    };
  }, [
    data.garments,
    data.preferences,
    data.outfits,
    data.notes,
    data.community,
    today,
  ]);
}
export function Vote({ look, more = true }) {
  const { preferences, remember } = useData(),
    votes = preferences.ratings || [],
    name = look.name;
  const current = votes.find(
    (v) => v.name === name && (v.vote !== "skip" || v.date === dayKey()),
  );
  function rate(vote, reason) {
    const next = votes.filter((v) => v.name !== name);
    if (vote !== current?.vote || reason)
      next.push({ name, vote, date: dayKey(), reason });
    remember("ratings", next);
  }
  return (
    <div className="vote">
      {Object.entries({
        like: "Like",
        dislike: "Dislike",
        skip: "Skip today",
      }).map(([value, title]) => (
        <button
          key={value}
          aria-pressed={current?.vote === value}
          onClick={() => rate(value)}
        >
          {current?.vote === value ? "Undo " : ""}
          {title}
        </button>
      ))}
      {current?.vote === "dislike" && (
        <select
          aria-label="Why dislike this look?"
          value={current.reason || ""}
          onChange={(e) => rate("dislike", e.target.value)}
        >
          <option disabled value="">
            Why?
          </option>
          {["Colour", "Fit", "Occasion", "Weather"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      )}
      {more && (
        <Link to={"/discover?similar=" + encodeURIComponent(name)}>
          Similar looks ↗
        </Link>
      )}
    </div>
  );
}

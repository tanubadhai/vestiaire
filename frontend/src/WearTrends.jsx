import React from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { useData } from "./workspace";
import { dayKey } from "./Home";
import { wearTrends, weeklyCsv } from "./wearMetrics";
const label = (date) =>
  new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
export function WearTrends() {
  const { garments, notes } = useData(),
    today = dayKey();
  const { weeks, days, total, distinct, repeat, pair } = React.useMemo(
    () => wearTrends(garments, notes, today),
    [garments, notes, today],
  );
  return (
    <section aria-label="Wear trends" className="wearPanel">
      <div>
        <span className="eyebrow">
          Last 28 days · {label(weeks[0].start)} – {label(today)}
        </span>
        <h2>
          Your <i>rotation</i>
        </h2>
        <p>
          {total ? (
            <>
              You logged <strong>{total}</strong>{" "}
              {total === 1 ? "look" : "looks"} across <strong>{days}</strong>{" "}
              {days === 1 ? "day" : "days"}. You wore{" "}
              <strong>{distinct}</strong> distinct{" "}
              {distinct === 1 ? "piece" : "pieces"} and repeated{" "}
              <strong>{repeat}</strong>.
            </>
          ) : (
            "Log an outfit in your diary to start tracking weekly wear and the combinations you return to."
          )}
        </p>
        {pair && (
          <p>
            <strong>
              {pair.first.name} + {pair.second.name}
            </strong>
            <br />
            Together in {pair.together} of {total} looks. {pair.lift.toFixed(2)}
            × the frequency expected if you picked each piece independently.
          </p>
        )}
        <div className="editLinks">
          <Link to={total ? "/report" : "/journal"}>
            {total ? "Monthly report →" : "Log a look →"}
          </Link>
          {total > 0 && (
            <a
              download={"vestiaire-weeks-" + today + ".csv"}
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(weeklyCsv(weeks))
              }
            >
              <Download size={16} /> Weekly CSV
            </a>
          )}
        </div>
      </div>
      <div className="weeklyChart">
        <span className="eyebrow">Days logged per week</span>
        {weeks.map((w) => (
          <div key={w.start} className="weekLine">
            <span>
              {label(w.start)} – {label(w.end)}
            </span>
            <div>
              <span style={{ width: (w.days / 7) * 100 + "%" }} />
            </div>
            <strong>{w.days} / 7</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

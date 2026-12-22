import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, useData } from "./workspace";
import { section } from "./features";
import "./pulse.css";
export function ActivityMeter() {
  const { pulse, track } = useData();
  const { pathname } = useLocation();
  const key = section(pathname);
  useEffect(() => {
    if (!pulse?.enabled || !key) return;
    track("open", key);
    let foreground = 0,
      last = Date.now();
    function tick() {
      const now = Date.now();
      if (document.visibilityState === "visible" && document.hasFocus())
        foreground += Math.min(5000, now - last);
      last = now;
      if (foreground >= 60000) {
        foreground -= 60000;
        track("minute", key);
      }
    }
    const timer = window.setInterval(tick, 5000);
    return () => window.clearInterval(timer);
  }, [pulse?.enabled, key, track]);
  return null;
}
export function UsageNotice() {
  const { pulse, updatePulse } = useData();
  const [busy, set] = useState(false),
    [error, warn] = useState(false);
  if (!pulse?.notice) return null;
  async function choose(input) {
    set(true);
    try {
      await updatePulse(input);
    } catch {
      warn(true);
    } finally {
      set(false);
    }
  }
  return (
    <aside className="usageNotice" aria-label="Usage analytics">
      <div>
        <strong>
          {pulse.enabled
            ? "Usage analytics are now on by default"
            : "Usage analytics are still off"}
        </strong>
        <p>
          Vestiaire links daily feature opens, saves and focused minutes to your
          account for up to 90 days. Photos, text, searches and past activity
          are excluded. Change this anytime in My account.
        </p>
        {error && <p role="alert">Could not save your choice. Try again.</p>}
      </div>
      <div className="actions">
        <button
          className="outline"
          disabled={busy}
          onClick={() =>
            choose(pulse.enabled ? { enabled: false } : { notice: false })
          }
        >
          {pulse.enabled ? "Turn off and delete activity" : "Keep off"}
        </button>
        <button
          className="outline"
          disabled={busy}
          onClick={() =>
            choose(pulse.enabled ? { notice: false } : { enabled: true })
          }
        >
          {pulse.enabled ? "Got it" : "Turn on"}
        </button>
      </div>
    </aside>
  );
}
export function Choices({ close }) {
  const { pulse, updatePulse } = useData();
  const [busy, set] = useState(false),
    [msg, say] = useState("");
  async function save(input) {
    set(true);
    try {
      await updatePulse(input);
      say(
        "trends" in input
          ? "Catalogue preference updated."
          : "opinion" in input
            ? "Feedback updated."
            : input.enabled
              ? "Usage analytics are on."
              : "Analytics off. Your activity history was removed.",
      );
    } catch {
      say("Could not update this choice. Please try again.");
    } finally {
      set(false);
    }
  }
  if (!pulse) return <p role="status">Checking privacy settings…</p>;
  if (pulse.error)
    return (
      <p role="alert">Privacy settings unavailable. Reload to try again.</p>
    );
  return (
    <>
      {pulse.owner && (
        <Link className="primary" to="/admin" onClick={close}>
          Open owner dashboard
        </Link>
      )}
      <details>
        <summary>Usage analytics · {pulse.enabled ? "On" : "Off"}</summary>
        <p>
          Optional. Help improve Vestiaire by sharing daily feature opens,
          completed saves and approximate active minutes. We link counts to your
          account for up to 90 days. No typed text, photos or searches are sent
          with these events.
        </p>
        <p>
          Turning this off removes your activity and excludes your choices from
          trends. Your saved work and personal recommendations stay intact.
        </p>
        {pulse.enabled && (
          <label className="usageChoice">
            <input
              type="checkbox"
              checked={!!pulse.trends}
              disabled={busy}
              onChange={(e) => save({ trends: e.target.checked })}
            />
            Include my current catalogue likes, pins and favourites in group
            trends
          </label>
        )}
        <button
          className="outline"
          disabled={busy}
          onClick={() => save({ enabled: !pulse.enabled })}
        >
          {pulse.enabled
            ? "Turn off and delete activity"
            : "Allow usage analytics"}
        </button>
      </details>
      <details>
        <summary>Give product feedback</summary>
        <p>
          Share one rating with the owner. Your private style notes stay
          separate. Choose “No rating” to remove your response.
        </p>
        <label>
          Product rating
          <select
            value={pulse.opinion}
            disabled={busy}
            onChange={(e) => save({ opinion: e.target.value })}
          >
            <option value="">No rating</option>
            {["Helpful", "Confusing", "Missing features"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </details>
      <p role="status">{msg}</p>
    </>
  );
}
const percent = (n, total) =>
  total ? Math.round((100 * n) / total) + "%" : "—";
function Metrics({ items }) {
  return (
    <dl className="pulseStats">
      {items.map(([label, n]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{n}</dd>
        </div>
      ))}
    </dl>
  );
}
function Bars({ title, items }) {
  const max = Math.max(1, ...items.map((r) => r.n));
  return (
    <section>
      <h3>{title}</h3>
      {items.length ? (
        items.map(({ name, n }) => (
          <div key={name} className="pulseRow">
            <span>{name}</span>
            <meter aria-label={name} value={n} max={max} />
            <b>{n}</b>
          </div>
        ))
      ) : (
        <p>No reportable results yet.</p>
      )}
    </section>
  );
}
export function Owner() {
  const { user, pulse } = useData();
  const [data, show] = useState(),
    [error, warn] = useState(false),
    [busy, setBusy] = useState(false),
    [version, refresh] = useState(0);
  useEffect(() => {
    if (!pulse?.owner) return;
    let active = true;
    setBusy(true);
    api("owner", "GET", undefined, user.id)
      .then((r) => {
        if (active) {
          show(r);
          warn(false);
        }
      })
      .catch((e) => {
        if (active) {
          if (e.status === 403) show(null);
          warn(true);
        }
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [
    user.id,
    pulse?.owner,
    pulse?.enabled,
    pulse?.trends,
    pulse?.opinion,
    version,
  ]);
  useEffect(() => {
    if (!pulse?.owner) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh((n) => n + 1);
    }, 60000);
    return () => window.clearInterval(timer);
  }, [pulse?.owner]);
  if (pulse?.error)
    return <p role="alert">Could not check access. Reload to retry.</p>;
  if (user.id === "demo" || (pulse && !pulse.owner))
    return (
      <section className="pulse">
        <h1>
          Owner <i>dashboard</i>
        </h1>
        {user.id === "demo" ? (
          <a href="/admin">Exit demo and sign in</a>
        ) : (
          <>
            <p>
              Only the verified Vestiaire owner can view Studio pulse. Open My
              account → Security & recovery and check for “Email verified”.
              Verification in Brevo alone does not verify your Vestiaire
              account.
            </p>
            <p>
              If your email is already verified, check that you signed in with
              the configured owner address. Other accounts cannot view
              analytics.
            </p>
            <button
              className="primary"
              onClick={() => document.querySelector(".avatar")?.click()}
            >
              Open My account
            </button>
          </>
        )}
        <Link className="outline" to="/">
          Return home
        </Link>
      </section>
    );
  const controls = (
    <div className="actions">
      <button
        className="outline"
        disabled={busy}
        onClick={() => refresh((n) => n + 1)}
      >
        {busy ? "Refreshing…" : "Refresh report"}
      </button>
      <small role="status">
        {error
          ? "Refresh failed. Please try again in a minute."
          : data
            ? "Updated " +
              new Date(data.asOf).toLocaleTimeString() +
              " · Refreshes every minute while visible."
            : ""}
      </small>
    </div>
  );
  if (!data)
    return error ? controls : <p role="status">Preparing your report…</p>;
  const {
    accounts,
    joined,
    outfits,
    uploads,
    service,
    signals,
    health,
    series,
    segments,
    cohorts,
  } = data;
  const peak = Math.max(1, ...series.map((r) => r.n));
  return (
    <article className="pulse">
      <div className="dateline">
        <span>Owner edition · Private</span>
        <time>{new Date(data.asOf).toLocaleString()}</time>
      </div>
      <h1>
        Studio <i>pulse</i>
      </h1>
      {controls}
      <p>Current accounts and collections · daily boundaries in UTC</p>
      <Metrics
        items={[
          ["Registered", accounts],
          ["Joined · 30 days", joined],
          ["New looks saved¹", outfits],
          ["Personal uploads", uploads],
        ]}
      />
      <small>
        ¹ Current user-created outfits marked since this release. Starter looks
        are excluded.
      </small>
      <h2>Audience</h2>
      <p>
        {signals.enabled} accounts have analytics enabled. Active means a
        recorded feature event. Demo visitors are excluded.
      </p>
      <Metrics
        items={[
          ["Today", data.daily],
          ["7 days", data.weekly],
          ["30 days", data.monthly],
          ["30-day retention", percent(data.retained, data.previous)],
        ]}
      />
      <p>
        {data.retained} of {data.previous} people active in the previous 30 days
        returned this period.
      </p>
      <figure>
        <figcaption>Daily active accounts · last 30 days</figcaption>
        <div className="pulseGraph" aria-hidden="true">
          {series.map((r) => (
            <div
              key={r.date}
              title={r.date + " · " + r.n}
              style={{ height: (100 * r.n) / peak + "%" }}
            />
          ))}
        </div>
        <div className="dateline">
          <span>{series[0].date}</span>
          <span>Peak {Math.max(...series.map((r) => r.n))}</span>
          <span>Today</span>
        </div>
        <details>
          <summary>Daily counts</summary>
          {series.map((r) => (
            <p key={r.date}>
              {r.date} · {r.n}
            </p>
          ))}
        </details>
      </figure>
      <h2>Feature use</h2>
      <p>
        Last 30 days. Minutes count full minutes in a focused tab. Saves include
        successful record writes and preference changes.
      </p>
      {data.pages.length ? (
        <table>
          <thead>
            <tr>
              <th>Feature</th>
              <th>Opens</th>
              <th>Minutes</th>
              <th>Saves</th>
            </tr>
          </thead>
          <tbody>
            {data.pages.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td>{r.open}</td>
                <td>{r.minute}</td>
                <td>{r.save}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>Waiting for activity.</p>
      )}
      <Bars
        title="Studio and planner days without a save"
        items={data.pages
          .filter((r) =>
            ["Studio", "Week planner", "Calendar", "Mood boards"].includes(
              r.name,
            ),
          )
          .map((r) => ({ name: r.name, n: r.noSave }))}
      />
      <p>
        One count per participant, feature and UTC day with an open but no saved
        record. Browsing can also explain these counts.
      </p>
      <h2>Style signals</h2>
      <p>
        {signals.sample} participants share current catalogue choices. Each
        result needs at least five participating accounts.
      </p>
      <div className="pulseGrid">
        <Bars title="Aesthetics" items={signals.styles} />
        <Bars title="Liked looks" items={signals.likes} />
        <Bars title="Pinned looks" items={signals.pins} />
        <Bars title="Favourite pieces" items={signals.pieces} />
      </div>
      <h3>Movement in style likes</h3>
      <p>
        Accounts with current likes dated in each 30-day window. Both periods
        require at least five participants per style.
      </p>
      {signals.shifts.length ? (
        <table>
          <thead>
            <tr>
              <th>Style</th>
              <th>Previous</th>
              <th>Current</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {signals.shifts.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td>{r.then}</td>
                <td>{r.n}</td>
                <td>
                  {r.n > r.then ? "+" : ""}
                  {r.n - r.then}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>Waiting for comparable periods.</p>
      )}
      <h2>Return visits</h2>
      <div className="pulseGrid">
        <Bars
          title="Days active this month (rolling)"
          items={["One day", "2–7 days", "8+ days"].map((name, i) => ({
            name,
            n: segments[i],
          }))}
        />
        <Bars
          title="Product feedback"
          items={data.opinions.map((r) => ({ name: r._id, n: r.n }))}
        />
      </div>
      <p>
        First activity observed within 90 days, grouped into seven-day windows.
        Return measures activity in the following seven-day window.
      </p>
      <table>
        <thead>
          <tr>
            <th>Week from</th>
            <th>Accounts</th>
            <th>Back</th>
            <th>Rate</th>
          </tr>
        </thead>
        <tbody>
          {cohorts.map((r) => (
            <tr key={r.start}>
              <th scope="row">{r.start}</th>
              <td>{r.size}</td>
              <td>{r.back}</td>
              <td>{percent(r.back, r.size)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        className="outline"
        onClick={() => {
          const file = new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
          });
          const url = URL.createObjectURL(file);
          const a = document.createElement("a");
          a.href = url;
          a.download = "vestiaire-summary-" + data.asOf.slice(0, 10) + ".json";
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }}
      >
        Download aggregate report
      </button>
      <h2>Service health</h2>
      <p>
        Last 30 days since monitoring began. Signup completion uses valid
        submissions, including repeats. Errors count Express server errors.
      </p>
      <Metrics
        items={[
          ["Submitted", service.submitted],
          ["Completed", service.completed],
          ["Completion", percent(service.completed, service.submitted)],
          ["Server errors", service.errors],
        ]}
      />
      {health ? (
        <p>
          Database · {health.state} · {health.percent}% of 512 MB ·{" "}
          {health.latencyMs} ms ping · sampled{" "}
          {new Date(health.measuredAt).toLocaleString()}
        </p>
      ) : (
        <p>Awaiting the first database sample.</p>
      )}
    </article>
  );
}

import React, { useState, useEffect } from "react";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { api, useData, useNotes } from "./workspace";
import { Recover, Protection } from "./Security";
import { Offline, Unlock } from "./Offline";
import { Choices } from "./Pulse";
import { Modal } from "./ui";
import "./account.css";

const cloud = import.meta.env.MODE === "cloud";
export function Access({ children }) {
  const [user, setUser] = useState(),
    [error, warn] = useState("");
  useEffect(() => {
    let live = true;
    const query = new URLSearchParams(location.search);
    if (location.pathname === "/offline") return;
    if (query.has("demo")) {
      import("./demo")
        .then((m) => setUser(m.sample(query.get("demo") || "Dark Academia")))
        .catch(() => warn("Unable to load demo"));
      return;
    }
    const check = () =>
      api("auth/me")
        .then((u) => {
          if (live) {
            warn("");
            setUser(u);
          }
        })
        .catch((e) => {
          if (live) {
            if (e.status === 401) {
              warn("");
              setUser(null);
            } else warn("Unable to reach your wardrobe.");
          }
        });
    const expire = () => setUser(null);
    const sync = (e) => {
      if (e.key === "vestiaire-account") location.reload();
    };
    check();
    window.addEventListener("storage", sync);
    window.addEventListener("session-ended", expire);
    window.addEventListener("focus", check);
    return () => {
      live = false;
      window.removeEventListener("storage", sync);
      window.removeEventListener("session-ended", expire);
      window.removeEventListener("focus", check);
    };
  }, []);
  if (location.pathname === "/offline" && !user)
    return <Unlock done={setUser} />;
  if (error)
    return (
      <main className="entry hosted">
        <div className="entryArt">
          <i className="monogram">V</i>
        </div>
        <section>
          <div className="entryPanel">
            <div className="logo">Vestiaire</div>
            <h1>
              Wardrobe <i>offline</i>
            </h1>
            <p role="alert">
              The account service is unavailable. Sign-in and saving will resume
              when it reconnects.
            </p>
            <a className="demoButton" href="/?demo=Coquette">
              Open offline demo
            </a>
            <a href="/offline">Open encrypted wardrobe</a>
            <button className="primary" onClick={() => location.reload()}>
              Try again
            </button>
          </div>
        </section>
      </main>
    );
  if (user === undefined) return <main role="status">Opening Vestiaire…</main>;
  return user ? (
    children(user)
  ) : (
    <SignIn
      done={(u) => {
        signal();
        setUser(u);
      }}
    />
  );
}
function signal() {
  try {
    localStorage.setItem("vestiaire-account", String(Date.now()));
  } catch {
    /* Focus checks also refresh the session when storage is disabled. */
  }
}
function SignIn({ done }) {
  const [newUser, register] = useState(false),
    [busy, wait] = useState(false),
    [show, reveal] = useState(false),
    [error, warn] = useState("");
  async function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    if (newUser) body.analytics = body.analytics === "on";
    warn("");
    wait(true);
    try {
      done(await api("auth/" + (newUser ? "register" : "login"), "POST", body));
    } catch (e) {
      warn(e.message);
      wait(false);
    }
  }
  return (
    <main className="entry">
      <div className="entryArt" aria-hidden="true">
        <div className="flatlay">
          {[
            "145798248",
            "112860122",
            "155332180",
            "121392647",
            "176835335",
            "198087512",
          ].map((id) => (
            <img key={id} alt="" src={"/retail/" + id + ".webp"} />
          ))}
        </div>
        <div>
          <i>Stacks at dusk</i>
          <span>Dark Academia</span>
        </div>
      </div>
      <section>
        <div className="entryPanel">
          <div className="logo">Vestiaire</div>
          <h1 aria-live="polite" aria-atomic="true">
            {newUser ? (
              <>
                Create an <i>account</i>
              </>
            ) : (
              <>
                {location.pathname === "/admin" ? (
                  <>
                    Owner <i>dashboard</i>
                  </>
                ) : (
                  <>
                    Welcome <i>back</i>
                  </>
                )}
              </>
            )}
          </h1>
          <p>
            {newUser
              ? cloud
                ? "Start with 450 pieces and 120 styled looks. Your uploads stay private. We count signups and service errors without storing personal details in those counts."
                : "Choose a starting wardrobe. You can add your own pieces anytime."
              : location.pathname === "/admin"
                ? "Sign in with your Vestiaire owner account. Verify its email in My account → Security & recovery. Your Brevo login is separate."
                : "Sign in to your wardrobe, saved looks and style portrait."}
          </p>
          {cloud && (
            <a href="/photo-credits.html" target="_blank" rel="noreferrer">
              Photo credits ↗
            </a>
          )}
          <a className="demoButton" href="/?demo=Dark+Academia">
            Explore the live demo <ArrowRight />
          </a>
          <form key={newUser ? "register" : "login"} onSubmit={submit}>
            {newUser && (
              <label>
                Name
                <input
                  required
                  maxLength={60}
                  name="name"
                  autoComplete="name"
                />
              </label>
            )}
            <label>
              Email
              <input
                required
                type="email"
                maxLength={254}
                name="email"
                autoComplete="email"
              />
            </label>
            <div className="passwordField">
              <label htmlFor="entryPassword">Password</label>
              <div className="secret">
                <input
                  required
                  id="entryPassword"
                  aria-describedby={newUser ? "passwordHelp" : undefined}
                  type={show ? "text" : "password"}
                  minLength={12}
                  maxLength={128}
                  name="password"
                  autoComplete={newUser ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => reveal(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </div>
            {newUser && (
              <>
                <small id="passwordHelp">
                  Use 12 to 128 characters. After joining, open My account →
                  Security & recovery to save a backup code and check email
                  verification.
                </small>
                <label className="usageChoice">
                  <input
                    type="checkbox"
                    name="analytics"
                    defaultChecked
                    aria-describedby="usageNote"
                  />
                  Share usage analytics
                </label>
                <small id="usageNote">
                  On by default. We link daily feature opens, saves and focused
                  minutes to your account for up to 90 days. Uncheck now or turn
                  off and delete activity in My account. Photos, text and
                  searches are excluded.
                </small>
                {!cloud && (
                  <label>
                    Starting wardrobe
                    <select name="starter">
                      <option value="full">Full collection · 450 pieces</option>
                      <option value="small">Mini collection · 9 pieces</option>
                      <option value="empty">Start empty</option>
                    </select>
                  </label>
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              {busy ? "Opening…" : newUser ? "Create account" : "Sign in"}
              <ArrowRight />
            </button>
          </form>
          {!newUser && <Recover done={done} />}
          <button
            className="switchAuth"
            disabled={busy}
            onClick={() => {
              register(!newUser);
              warn("");
              reveal(false);
            }}
          >
            {newUser ? "Already registered? Sign in" : "Create an account"}
          </button>
        </div>
      </section>
    </main>
  );
}
export function Account() {
  const { user, flush } = useData(),
    [sessions, list] = useState([]),
    [open, toggle] = useState(false),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const { rows, write, remove } = useNotes("feedback");
  return (
    <>
      <button
        className="avatar"
        aria-label="My account"
        onClick={() => toggle(true)}
      >
        {user.name.slice(0, 1).toUpperCase()}
      </button>
      {open && (
        <Modal title="My account" close={() => toggle(false)}>
          <div className="accountPanel">
            <h3>{user.name}</h3>
            <p>{user.email}</p>
            {user.id !== "demo" && (
              <>
                <Choices close={() => toggle(false)} />
                <Protection />
              </>
            )}
            <Offline />
            {user.id === "demo" ? (
              <a className="primary" href="/">
                {user.offline ? "Close copy" : "Exit demo"}
              </a>
            ) : (
              <>
                <button
                  className="outline"
                  onClick={async () => {
                    try {
                      list(
                        await api("auth/sessions", "GET", undefined, user.id),
                      );
                    } catch (e) {
                      warn(e.message);
                    }
                  }}
                >
                  Active sessions
                </button>
                {sessions.map((s, i) => (
                  <p key={i}>
                    {s.current ? "This session" : "Other session"} · expires{" "}
                    {new Date(s.expires).toLocaleString()}
                  </p>
                ))}
                {sessions.length > 1 && (
                  <button
                    className="outline"
                    onClick={async () => {
                      try {
                        await api("auth/revoke", "POST", {}, user.id);
                        list(sessions.filter((s) => s.current));
                      } catch (e) {
                        warn(e.message);
                      }
                    }}
                  >
                    Sign out other sessions
                  </button>
                )}
                <details>
                  <summary>Data & privacy</summary>
                  <p>
                    Wardrobe photos, activity and preferences are saved with
                    your account. Recommendations run in your browser. Your
                    diary export is available in Wrapped. Deletion removes the
                    account and its live records permanently.
                  </p>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (
                        !confirm(
                          "Permanently delete this account, its photos and all wardrobe data?",
                        )
                      )
                        return;
                      const password = e.currentTarget.password.value;
                      wait(true);
                      try {
                        await flush();
                        await api("auth/erase", "POST", { password }, user.id);
                        signal();
                        location.replace("/");
                      } catch (e) {
                        warn(e.message);
                        wait(false);
                      }
                    }}
                  >
                    <label>
                      Confirm current password
                      <input
                        type="password"
                        name="password"
                        autoComplete="current-password"
                        required
                      />
                    </label>
                    <button disabled={busy}>Permanently delete account</button>
                  </form>
                </details>
                <button
                  className="outline"
                  disabled={busy}
                  onClick={async () => {
                    wait(true);
                    try {
                      await flush();
                      await api("auth/logout", "POST");
                      signal();
                      location.replace("/");
                    } catch (e) {
                      warn(e.message);
                      wait(false);
                    }
                  }}
                >
                  Sign out
                </button>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const text = form.elements.feedback.value.trim();
                if (!text) return;
                wait(true);
                if (await write("Style feedback", { text })) form.reset();
                wait(false);
              }}
            >
              <label>
                Private style feedback
                <textarea
                  name="feedback"
                  required
                  maxLength={2000}
                  placeholder="What worked for you? What would you change?"
                />
              </label>
              <small>Saved to your account only.</small>
              <button className="primary" disabled={busy}>
                Save feedback
              </button>
            </form>
            {rows.map((r) => (
              <div key={r._id} className="line">
                <p>{r.payload.text}</p>
                <button onClick={() => remove(r._id)}>Remove</button>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

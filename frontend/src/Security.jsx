import React, { useEffect, useState } from "react";
import { api, useData } from "./workspace";
import { renderLook } from "./media";
import "./security.css";
const message = (e) =>
  e.name === "NotAllowedError"
    ? "Passkey prompt closed. Try again or sign in with your password."
    : e.message;
export function Recover({ done }) {
  const [open, show] = useState(false),
    [email, set] = useState(""),
    [notice, say] = useState(""),
    [busy, wait] = useState(false),
    [mail, enable] = useState(false);
  async function run(fn) {
    wait(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="security">
      <div className="safeActions">
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const { startAuthentication } =
                await import("@simplewebauthn/browser");
              const optionsJSON = await api("auth/passkey/start", "POST", {});
              done(
                await api(
                  "auth/passkey/finish",
                  "POST",
                  await startAuthentication({ optionsJSON }),
                ),
              );
            })
          }
        >
          Use a passkey
        </button>
        <button
          disabled={busy}
          aria-expanded={open}
          onClick={() => {
            show(!open);
            say("");
            if (!open)
              api("auth/methods")
                .then((r) => enable(r.mail))
                .catch(() => {});
          }}
        >
          Forgot password?
        </button>
      </div>
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              await api("auth/reset", "POST", values);
              show(false);
              say(
                "Password reset. Sign in and create a fresh recovery code and passkey.",
              );
            });
          }}
        >
          <p>
            Use your saved one-time code. Resetting signs out every device and
            removes the old passkey. Without a code, try your passkey
            {mail
              ? " or request an email if verified"
              : " if you enrolled one. After signing in, open Security & recovery to change your password"}
            .
          </p>
          <label>
            Account email
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          {mail && (
            <button
              type="button"
              disabled={!email || busy}
              onClick={() =>
                run(async () => {
                  await api("auth/request", "POST", { email });
                  say("If verified, check your inbox for a 15-minute code.");
                })
              }
            >
              Email a reset code
            </button>
          )}
          <label>
            Recovery code
            <input
              type="password"
              name="code"
              required
              autoComplete="one-time-code"
              minLength={48}
              maxLength={48}
            />
          </label>
          <label>
            New password · 12–128 characters
            <input
              required
              type="password"
              name="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
            />
          </label>
          <button className="primary" disabled={busy}>
            Reset password
          </button>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
export function Protection() {
  const { user, community, consent } = useData();
  const [info, update] = useState({}),
    [secret, set] = useState(""),
    [code, store] = useState(""),
    [notice, say] = useState(""),
    [busy, wait] = useState(false),
    [verify, enter] = useState("");
  const call = (path, body) =>
    api("auth/" + path, body ? "POST" : "GET", body, user.id);
  useEffect(() => {
    call("security")
      .then(update)
      .catch((e) => say(e.message));
  }, []);
  const [mailPassword, setMailPassword] = useState("");
  const [resend, requestNew] = useState(false);
  const [clock, tick] = useState(Date.now);
  useEffect(() => {
    if (!info.pendingUntil) return;
    const timer = window.setInterval(() => tick(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, [info.pendingUntil]);
  const pending = !resend && Date.parse(info.pendingUntil) > clock;
  const valid = /^(?:[0-9a-f]{12}|[0-9a-f]{48})$/i.test(verify);
  async function action(name) {
    wait(true);
    say("");
    store("");
    try {
      const body = { password: name === "verify" ? mailPassword : secret };
      if (name === "verify") {
        if (pending) {
          if (!valid) throw Error("Copy the complete verification code.");
          body.code = verify;
          if (info.confirmedHere) delete body.password;
        } else requestNew(true);
      }
      const response = await call(name, body);
      if (name === "enroll") {
        const { startRegistration } = await import("@simplewebauthn/browser");
        await call(
          "enroll/finish",
          await startRegistration({ optionsJSON: response }),
        );
      }
      if (name === "backup") store(response.code);
      if (name === "verify" && body.code)
        window.dispatchEvent(new window.Event("privacy-change"));
      if (name === "verify" && !body.code) {
        requestNew(false);
        tick(Date.now());
        say("Sent. Check the newest verification email, including Spam.");
      } else say("Security settings updated.");
      set("");
      setMailPassword("");
      enter("");
      update(await call("security"));
    } catch (e) {
      if (name === "verify" && e.status === 400)
        call("security")
          .then(update)
          .catch(() => {});
      say(
        e.status === 429
          ? "Too many attempts. Wait before retrying. Only three emails can be requested per hour."
          : message(e),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="security">
      <details
        onToggle={(e) => {
          if (!e.currentTarget.open) {
            set("");
            store("");
            setMailPassword("");
            enter("");
            say("");
          }
        }}
      >
        <summary>Security & recovery</summary>
        {info.mail &&
          (info.verified ? (
            <p>Email verified</p>
          ) : (
            <section aria-label="Email verification">
              <h3>{pending ? "Enter your email code" : "Verify your email"}</h3>
              {!pending || !info.confirmedHere ? (
                <label>
                  Vestiaire password
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={mailPassword}
                    onChange={(e) => setMailPassword(e.target.value)}
                  />
                </label>
              ) : null}
              {pending ? (
                <>
                  <p>
                    Open the newest “Verify your Vestiaire email” sent to{" "}
                    {user.email}. This code expires at{" "}
                    {new Date(info.pendingUntil).toLocaleTimeString()}.{" "}
                    {info.confirmedHere
                      ? "Your password was already confirmed."
                      : ""}
                  </p>
                  <label>
                    Email verification code
                    <input
                      value={verify}
                      spellCheck={false}
                      autoCapitalize="none"
                      autoComplete="one-time-code"
                      onChange={(e) =>
                        enter(e.target.value.replace(/[\s-]/g, ""))
                      }
                      onPaste={(e) => {
                        const text = e.clipboardData.getData("text");
                        const found = text.match(
                          /\b(?:[a-f0-9]{48}|[a-f0-9]{12})\b/gi,
                        );
                        if (found?.length === 1) {
                          e.preventDefault();
                          enter(found[0]);
                        }
                      }}
                    />
                  </label>
                  {verify && !valid && (
                    <p>
                      Paste the complete code. New emails contain 12 characters.
                      Older codes contain 48.
                    </p>
                  )}
                  <button
                    className="primary"
                    disabled={
                      busy || !valid || (!info.confirmedHere && !mailPassword)
                    }
                    onClick={() => action("verify")}
                  >
                    Verify email
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      requestNew(true);
                      enter("");
                      say("");
                    }}
                  >
                    Request a different code
                  </button>
                </>
              ) : (
                <>
                  <p>
                    Use your Vestiaire password to send a code to {user.email}.
                    Only the newest code works for 15 minutes.
                  </p>
                  <button
                    className="primary"
                    disabled={!mailPassword || busy}
                    onClick={() => action("verify")}
                  >
                    Send verification code
                  </button>
                  {resend && Date.parse(info.pendingUntil) > clock && (
                    <button disabled={busy} onClick={() => requestNew(false)}>
                      Use existing code
                    </button>
                  )}
                </>
              )}
            </section>
          ))}
        <p role="status">{notice}</p>
        <h3>Passkeys and recovery</h3>
        <p>
          Backup code · {info.backup ? "active" : "not set"}
          <br />
          Passkey · {info.passkey ? "active" : "not set"}
        </p>
        <label>
          Current password
          <input
            type="password"
            autoComplete="current-password"
            value={secret}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <p>
          Save your code in a password manager. A new code replaces the previous
          one. Only one passkey is supported.
        </p>
        <div className="safeActions">
          {[
            [
              "backup",
              info.backup ? "Replace recovery code" : "Create recovery code",
            ],
            ["enroll", info.passkey ? "Replace passkey" : "Add passkey"],
            ...(info.passkey ? [["unlink", "Remove passkey"]] : []),
          ].map(([k, t]) => (
            <button
              key={k}
              disabled={busy || !secret}
              onClick={() => action(k)}
            >
              {t}
            </button>
          ))}
        </div>
        {info.passkey && (
          <details>
            <summary>Change password with passkey</summary>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const password = e.currentTarget.elements.password.value;
                wait(true);
                try {
                  const { startAuthentication } =
                    await import("@simplewebauthn/browser");
                  const optionsJSON = await call("change/start", {});
                  const response = await startAuthentication({ optionsJSON });
                  await call("change/finish", { ...response, password });
                  localStorage.setItem("vestiaire-account", String(Date.now()));
                  location.replace("/");
                } catch (e) {
                  say(message(e));
                  wait(false);
                }
              }}
            >
              <label>
                New account password
                <input
                  type="password"
                  name="password"
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </label>
              <p>
                This signs out all sessions and clears the recovery code. Your
                passkey stays active.
              </p>
              <button disabled={busy}>Confirm with passkey</button>
            </form>
          </details>
        )}
        {code && (
          <div className="codeBox">
            <label>
              Save now · shown once
              <input
                readOnly
                autoComplete="off"
                value={code}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <button onClick={() => store("")}>I saved my code</button>
          </div>
        )}
        {info.mail === false && (
          <p>
            Email delivery is unavailable. Set up a recovery code or passkey
            before signing out.
          </p>
        )}
      </details>
      <details>
        <summary>Community suggestions</summary>
        <p>
          Optional. Compare likes on public looks with other participants. Only
          looks supported by five or more similar accounts can influence your
          feed. No personal photos or names are shared. Turn off to stop
          contributing to future rankings.
        </p>
        <label>
          <input
            type="checkbox"
            disabled={!community || community.pending}
            checked={!!community?.enabled}
            onChange={(e) => consent(e.target.checked)}
          />{" "}
          Use my likes for community suggestions
        </label>
        {community?.enabled && (
          <p>
            {community.picks.length
              ? community.picks.length + " suggestions added to your feed."
              : "Waiting for enough matching likes."}
          </p>
        )}
      </details>
      <Links />
    </div>
  );
}
function Links() {
  const { user, outfits } = useData(),
    [rows, update] = useState([]),
    [error, warn] = useState("");
  useEffect(() => {
    api("shares", "GET", undefined, user.id)
      .then(update)
      .catch((e) => warn(e.message));
  }, []);
  return (
    <details>
      <summary>Shared links ({rows.length})</summary>
      {!rows.length && <p>No active links. Open a saved look to share it.</p>}
      {rows.map((r) => (
        <p key={r._id}>
          {outfits.find((o) => o._id === r.look)?.name || "Saved snapshot"} ·
          expires {new Date(r.expires).toLocaleString()}{" "}
          <button
            onClick={async () => {
              try {
                await api("shares/" + r._id, "DELETE", undefined, user.id);
                update(rows.filter((v) => v !== r));
              } catch (e) {
                warn(e.message);
              }
            }}
          >
            Revoke
          </button>
        </p>
      ))}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
export function Publish({ look }) {
  const { user, garments } = useData(),
    [hours, set] = useState(24),
    [link, result] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  if (user.id === "demo") return null;
  return (
    <details className="security">
      <summary>Share a snapshot</summary>
      <p>
        Anyone with this link can view or save the outfit image, including any
        uploaded photos. Only share images you have permission to publish.
        Revoke links under My account. Copies already saved cannot be revoked.
      </p>
      <label>
        Expires in
        <select value={hours} onChange={(e) => set(+e.target.value)}>
          {[1, 24, 168].map((n) => (
            <option key={n} value={n}>
              {n} hours
            </option>
          ))}
        </select>
      </label>
      <button
        className="outline"
        disabled={busy || !!link}
        onClick={async () => {
          wait(true);
          warn("");
          try {
            const canvas = await renderLook(
              look.items,
              garments,
              look.background,
            );
            const image = canvas.toDataURL("image/webp", 0.8);
            const r = await api(
              "shares",
              "POST",
              { look: look._id, hours, image },
              user.id,
            );
            result(location.origin + "/shared#" + r.token);
          } catch (e) {
            warn(e.message);
          } finally {
            wait(false);
          }
        }}
      >
        Create private link
      </button>
      {link && (
        <label>
          Copy now · shown once
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
export function Shared() {
  const [data, set] = useState(null),
    [error, warn] = useState("");
  useEffect(() => {
    let live = true,
      timer;
    const clear = () => {
      set(null);
      warn("This link has expired or been revoked.");
    };
    const read = async () => {
      try {
        const row = await api("auth/view", "POST", {
          token: location.hash.slice(1),
        });
        if (!live) return;
        set(row);
        warn("");
        window.clearTimeout(timer);
        timer = window.setTimeout(
          clear,
          Math.max(0, Date.parse(row.expires) - Date.now()),
        );
      } catch {
        if (live) clear();
      }
    };
    read();
    window.addEventListener("focus", read);
    window.addEventListener("hashchange", read);
    return () => {
      live = false;
      window.clearTimeout(timer);
      window.removeEventListener("focus", read);
      window.removeEventListener("hashchange", read);
    };
  }, []);
  return (
    <main className="sharedLook">
      <a className="logo" href="/">
        Vestiaire
      </a>
      <h1>
        A shared <i>look</i>
      </h1>
      {data ? (
        <>
          <img src={data.image} alt="Shared outfit snapshot" />
          <p>Expires {new Date(data.expires).toLocaleString()}</p>
        </>
      ) : (
        <p role="status">{error || "Opening snapshot…"}</p>
      )}
      <a className="primary" href="/?demo=Coquette">
        Explore the demo
      </a>
    </main>
  );
}

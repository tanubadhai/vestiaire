import { section } from "./features";
import {
  useCallback,
  useRef,
  useState,
  useEffect,
  createContext,
  useContext,
} from "react";
export const Workspace = createContext(null);
export const useData = () => useContext(Workspace);
export const src = (g) =>
  g.asset || "/api/photo/" + g._id + "?v=" + g.updatedAt;
export async function api(path, method = "GET", body, owner) {
  if (owner === "demo")
    return (await import("./demo")).simulate(path, method, body);
  const r = await fetch("/api/" + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(owner ? { "X-Account": owner } : {}),
    },
    body: JSON.stringify(body),
  });
  if (r.status === 204) return;
  if (r.status === 413)
    throw Error(
      "This upload is too large. Reduce the image or board size and retry.",
    );
  const data = await r.json();
  if (!r.ok) {
    if (owner && r.status === 401)
      window.dispatchEvent(new window.Event("session-ended"));
    throw Object.assign(Error(data.error), { status: r.status });
  }
  return data;
}
async function list(key, owner) {
  if (import.meta.env.MODE !== "cloud")
    return api(key, "GET", undefined, owner);
  let after,
    all = [];
  do {
    const page = await api(
      key + "?page=1" + (after ? "&after=" + after : ""),
      "GET",
      undefined,
      owner,
    );
    all.push(...page.rows);
    after = page.after;
  } while (after);
  return all;
}
export function useWorkspace(user) {
  const [data, set] = useState(null),
    [error, warn] = useState("");
  useEffect(() => {
    Promise.all([
      ...["garments", "outfits", "plans", "notes"].map((k) => list(k, user.id)),
      api("preferences", "GET", undefined, user.id),
    ])
      .then(([garments, outfits, plans, notes, preferences]) =>
        set({ garments, outfits, plans, notes, preferences }),
      )
      .catch((e) => warn(e.message));
  }, []);
  const [pulse, setPulse] = useState(null);
  useEffect(() => {
    if (user.id === "demo") return;
    let active = true;
    const refresh = () =>
      api("pulse", "GET", undefined, user.id)
        .then((r) => {
          if (active) setPulse(r);
        })
        .catch(() => {
          if (active) setPulse({ error: true });
        });
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("privacy-change", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("privacy-change", refresh);
    };
  }, [user.id]);
  async function updatePulse(input) {
    await api("pulse", "PUT", input, user.id);
    setPulse((old) => ({
      ...old,
      ...input,
      ...("enabled" in input
        ? { notice: false, trends: false }
        : "trends" in input
          ? { notice: false }
          : {}),
    }));
  }
  const track = useCallback(
    (action, feature = section(location.pathname)) => {
      if (!pulse?.enabled || !feature || user.id === "demo") return;
      api("pulse", "POST", { feature, action }, user.id).catch((e) => {
        if (e.status === 403) setPulse((old) => ({ ...old, enabled: false }));
      });
    },
    [user.id, pulse?.enabled],
  );
  async function save(key, id, body, method = id ? "PUT" : "POST") {
    const feature = section(location.pathname);
    const result = await api(key + (id ? "/" + id : ""), method, body, user.id);
    set((d) => ({
      ...d,
      [key]: !id
        ? [result, ...d[key]]
        : result
          ? d[key].map((x) => (x._id === id ? result : x))
          : d[key].filter((x) => x._id !== id),
    }));
    if (method !== "DELETE") track("save", feature);
    return result;
  }
  const [community, group] = useState(null);
  useEffect(() => {
    if (user.id !== "demo")
      api("community", "GET", undefined, user.id)
        .then(group)
        .catch(() => {});
  }, [user.id]);
  async function consent(enabled) {
    group({ enabled, pending: true, picks: [] });
    try {
      await api("community", "PUT", { enabled }, user.id);
    } catch (e) {
      group(community);
      warn(e.message);
      return;
    }
    const current = { enabled, picks: [] };
    group(
      enabled
        ? await api("community", "GET", undefined, user.id).catch(() => current)
        : current,
    );
  }
  const pending = useRef(Promise.resolve());
  function remember(key, value) {
    const feature = section(location.pathname);
    const old = data.preferences[key];
    set((d) => ({ ...d, preferences: { ...d.preferences, [key]: value } }));
    pending.current = pending.current
      .then(() => api("preferences", "PUT", { key, value }, user.id))
      .then(() => {
        if (key !== "recent" && key !== "theme" && !key.startsWith("studio-"))
          track("save", feature);
      })
      .catch((e) => {
        set((d) =>
          d.preferences[key] === value
            ? { ...d, preferences: { ...d.preferences, [key]: old } }
            : d,
        );
        warn("Could not sync settings. " + e.message);
      });
    return pending.current;
  }
  return {
    ...data,
    pulse,
    updatePulse,
    track,
    community,
    consent,
    flush: () => pending.current,
    user,
    error,
    save,
    warn,
    remember,
  };
}
export function useNotes(kind) {
  const { notes = [], save, warn } = useData();
  const rows = notes
    .filter((n) => n.kind === kind)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  async function write(name, payload, id) {
    try {
      return await save("notes", id, { kind, name, payload });
    } catch (e) {
      warn(e.message);
      window.scrollTo(0, 0);
      return null;
    }
  }
  function remove(id) {
    if (confirm("Remove this entry?"))
      return save("notes", id, null, "DELETE").catch((e) => warn(e.message));
  }
  return { rows, write, remove };
}

import { useState, useEffect, createContext, useContext } from "react";
export const Workspace = createContext(null);
export const useData = () => useContext(Workspace);
export const src = (g) =>
  g.asset || "/api/photo/" + g._id + "?v=" + g.updatedAt;
async function api(path, method = "GET", body) {
  const r = await fetch("/api/" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: JSON.stringify(body),
  });
  if (r.status === 204) return;
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
export function useWorkspace() {
  const [data, set] = useState(null),
    [error, warn] = useState("");
  useEffect(() => {
    Promise.all(["garments", "outfits", "plans"].map((k) => api(k)))
      .then(([garments, outfits, plans]) => set({ garments, outfits, plans }))
      .catch((e) => warn(e.message));
  }, []);
  async function save(key, id, body, method = id ? "PUT" : "POST") {
    const result = await api(key + (id ? "/" + id : ""), method, body);
    set((d) => ({
      ...d,
      [key]: !id
        ? [result, ...d[key]]
        : result
          ? d[key].map((x) => (x._id === id ? result : x))
          : d[key].filter((x) => x._id !== id),
    }));
    return result;
  }
  return { ...data, error, save, warn };
}

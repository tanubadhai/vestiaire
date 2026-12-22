import React, { useState } from "react";
import { catalog } from "./catalog";
import { src, useData } from "./workspace";
import { restore, copy } from "./demo";
const cache = "vestiaire-travel-1";
const encode = new window.TextEncoder();
async function keyFor(password, salt) {
  const base = await crypto.subtle.importKey(
    "raw",
    encode.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function pack(data, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(password, salt);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encode.encode(JSON.stringify(data)),
  );
  const url = URL.createObjectURL(new Blob([salt, iv, encrypted]));
  const a = document.createElement("a");
  a.href = url;
  a.download = "vestiaire-" + Date.now() + ".vestiaire";
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}
async function unpack(file, password) {
  if (!file || file.size > 60000000)
    throw Error("Choose a Vestiaire file under 60 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const key = await keyFor(password, bytes.slice(0, 16));
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(16, 28) },
    key,
    bytes.slice(28),
  );
  const data = JSON.parse(new window.TextDecoder().decode(plain));
  if (
    !Array.isArray(data.garments) ||
    data.garments.some(
      (g) => !/^\/retail\/\d+\.webp$|^data:image\/webp;base64,/.test(g.asset),
    )
  )
    throw Error("Invalid wardrobe.");
  return data;
}
export function Unlock({ done }) {
  const [error, say] = useState("");
  return (
    <main className="sharedLook">
      <a className="logo" href="/">
        Vestiaire
      </a>
      <h1>
        Offline <i>wardrobe</i>
      </h1>
      <p>
        Open your own encrypted copy. Changes stay in memory until you save
        another file. This copy never syncs with your online account.
      </p>
      <form
        className="security"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          try {
            done(restore(await unpack(f.get("file"), f.get("password"))));
          } catch {
            say("Check your file and passphrase.");
          }
        }}
      >
        <label>
          Wardrobe file
          <input type="file" required name="file" accept=".vestiaire" />
        </label>
        <label>
          File passphrase
          <input required autoComplete="off" type="password" name="password" />
        </label>
        <button className="primary">Unlock copy</button>
        <p role="alert">{error}</p>
      </form>
      <a href="/?demo=Coquette">Explore sample looks</a>
    </main>
  );
}
export function Offline() {
  const { user, garments, outfits, plans, notes, preferences } = useData();
  const [notice, say] = useState(""),
    [busy, wait] = useState(false);
  async function download() {
    wait(true);
    try {
      await navigator.serviceWorker.ready;
      const target = await window.caches.open(cache);
      const list = await (
        await fetch("/offline.json", { cache: "no-store" })
      ).json();
      const urls = [
        ...list.map((p) => "/" + p),
        ...catalog.map((g) => g.asset),
      ];
      for (let i = 0; i < urls.length; i += 6) {
        say("Saving public files · " + i + " / " + urls.length);
        await Promise.all(
          urls.slice(i, i + 6).map(async (url) => {
            if (await target.match(url)) return;
            const r = await fetch(url, { credentials: "omit" });
            if (!r.ok || r.headers.get("content-type")?.includes("text/html"))
              throw Error();
            await target.put(url, r);
          }),
        );
      }
      const page = await fetch("/", { credentials: "omit", cache: "no-store" });
      if (!page.ok) throw Error();
      await target.put("/offline-shell", page);
      say(
        "Ready. Bookmark /offline before disconnecting. Refresh this download after updates.",
      );
    } catch {
      say(
        "Download interrupted. Check your connection and device storage, then retry.",
      );
    } finally {
      wait(false);
    }
  }
  async function save(e) {
    e.preventDefault();
    wait(true);
    const form = e.currentTarget,
      password = form.elements.password.value;
    try {
      const data =
        user.id === "demo"
          ? copy()
          : { garments, outfits, plans, notes, preferences };
      const files = [];
      for (const g of data.garments) {
        if (g.asset) {
          files.push(g);
          continue;
        }
        const r = await fetch(src(g));
        if (!r.ok) throw Error();
        const blob = await r.blob();
        const asset = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        files.push({ ...g, asset });
      }
      await pack({ ...data, garments: files }, password);
      form.reset();
      say("Encrypted copy downloaded. Keep your file and passphrase safe.");
    } catch {
      say("Could not save every picture. Check your connection.");
    } finally {
      wait(false);
    }
  }
  if (import.meta.env.MODE !== "cloud") return null;
  return (
    <details className="security">
      <summary>Offline wardrobe</summary>
      <p>
        On Wi-Fi, download the public app and 450 photos (about 16 MB). Open
        your own file or a demo without a connection.
      </p>
      <div className="safeActions">
        <button
          disabled={busy || !("serviceWorker" in navigator)}
          onClick={download}
        >
          Download offline app
        </button>
        <button
          disabled={busy}
          onClick={async () => {
            await window.caches.delete(cache);
            say("Offline app removed. Downloaded files remain on your device.");
          }}
        >
          Remove offline app
        </button>
      </div>
      <form onSubmit={save}>
        <p>
          Save a separate encrypted copy including your photos, outfits and
          notes. Use a unique passphrase. Lost file passphrases cannot be
          recovered. Edits to a copy do not sync.
        </p>
        <label>
          File passphrase
          <input
            name="password"
            type="password"
            minLength={12}
            required
            autoComplete="new-password"
            placeholder="At least 12 characters"
          />
        </label>
        <button disabled={busy}>Save encrypted copy</button>
      </form>
      <p role="status">{notice}</p>
      <a href="/offline" target="_blank" rel="noreferrer">
        Open offline wardrobe ↗
      </a>
    </details>
  );
}

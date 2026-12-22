import React, { useEffect, useRef } from "react";

// Large outfit grids reuse the same photos. Limit simultaneous downloads
// and skip entries that scroll away before a connection becomes available.
const waiting = new Set();
let active = 0;
function drain() {
  while (active < 5 && waiting.size) {
    const job = waiting.values().next().value;
    waiting.delete(job);
    active++;
    job().finally(() => {
      active--;
      drain();
    });
  }
}
function PublicPhoto({ src, ...attributes }) {
  const ref = useRef(null);
  useEffect(() => {
    const img = ref.current;
    let disposed = false;
    const load = async () => {
      observer.disconnect();
      for (let attempt = 0; attempt < 3 && !disposed; attempt++) {
        img.src = src;
        try {
          await img.decode();
          if (!disposed) img.dataset.loaded = "true";
          return;
        } catch {
          await new Promise((resolve) =>
            window.setTimeout(resolve, 350 * (attempt + 1)),
          );
        }
      }
    };
    const observer = new window.IntersectionObserver(
      ([entry]) => {
        if (disposed) return;
        if (entry.isIntersecting) {
          waiting.add(load);
          drain();
        } else waiting.delete(load);
      },
      { rootMargin: "450px" },
    );
    observer.observe(img);
    return () => {
      disposed = true;
      observer.disconnect();
      waiting.delete(load);
    };
  }, [src]);
  return <img {...attributes} ref={ref} data-loaded="false" loading="eager" />;
}
export function CollectionPhoto(props) {
  return import.meta.env.MODE === "cloud" &&
    props.src?.startsWith("/retail/") ? (
    <PublicPhoto key={props.src} {...props} />
  ) : (
    <img {...props} />
  );
}

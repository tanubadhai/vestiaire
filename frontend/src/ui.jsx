import React, { useEffect, useRef } from "react";
import { Heart, X } from "lucide-react";
import { useData } from "./workspace";
export function Icon({ label, children, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}>
      {children}
    </button>
  );
}
export function HeartButton({ row, kind }) {
  const { save, warn } = useData();
  return (
    <Icon
      className="heart"
      label={"Favourite " + row.name}
      aria-pressed={row.favorite}
      onClick={() =>
        save(kind, row._id, { favorite: !row.favorite }, "PATCH").catch((e) =>
          warn(e.message),
        )
      }
    >
      <Heart fill={row.favorite ? "currentColor" : "none"} />
    </Icon>
  );
}
export function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <div className="line">
        <h2>{title}</h2>
        <Icon label="Close" onClick={close}>
          <X />
        </Icon>
      </div>
      {children}
    </dialog>
  );
}
export function Fields({ row, keys }) {
  return keys.map((k) => (
    <label key={k}>
      {k === "aesthetic"
        ? "Aesthetic tags"
        : k === "price"
          ? "Purchase price (₹)"
          : k}
      {k === "notes" ? (
        <textarea name={k} defaultValue={row[k]} maxLength={2000} />
      ) : (
        <input
          type={k === "price" ? "number" : "text"}
          min="0"
          step="0.01"
          required={["name", "colour"].includes(k)}
          name={k}
          defaultValue={row[k]}
          maxLength={100}
        />
      )}
    </label>
  ));
}
export function Filter({ rows, field, value, change }) {
  return (
    <select
      aria-label={field}
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      <option value="">Any {field}</option>
      {[...new Set(rows.map((r) => r[field]).filter(Boolean))].map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  );
}

"use client";

export const TumunuSec = () => (
  <input
    type="checkbox" aria-label="Tümünü seç" className="size-4.5 accent-lacivert"
    onChange={(e) => {
      const { checked } = e.target;
      e.target.closest("form")?.querySelectorAll<HTMLInputElement>('input[name="id"]:not(:disabled)').forEach((k) => { k.checked = checked; });
    }}
  />
);

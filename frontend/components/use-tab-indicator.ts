import { useLayoutEffect, useRef } from "react";

export function useTabIndicator<T extends HTMLElement>(selected: string | null) {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const row = ref.current;
    if (!row) return;
    const active = row.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (!active) {
      delete row.dataset.indicator;
      return;
    }

    const measure = () => {
      const rect = active.getBoundingClientRect();
      const left = rect.left - row.getBoundingClientRect().left;
      row.style.setProperty("--tab-x", left + "px");
      row.style.setProperty("--tab-width", rect.width + "px");
      row.dataset.indicator = "ready";
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    row.querySelectorAll("button").forEach(button => observer.observe(button));
    // The gap can change with the viewport even if button widths stay the same.
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [selected]);

  return ref;
}

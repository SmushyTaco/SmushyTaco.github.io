import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

import { examples } from "../examples";
import type { Project } from "../projects";
export default function Example(
  { icon, children }: { icon: Project["icon"]; children?: ReactNode },
) {
  const [ix, set] = useState(0);
  const reduced = useReducedMotion();
  const { title, labels, choices } = examples[icon];
  const inputs = useRef<HTMLDivElement>(null);
  // Astro renders the finite set of highlighted inputs at build time.
  useLayoutEffect(() => {
    inputs.current?.querySelectorAll<HTMLElement>("[data-input]").forEach(
      (panel, i) => {
        panel.hidden = i !== ix;
      },
    );
  }, [ix]);
  const choice = choices[ix];
  if (!choice) throw new Error(`Missing example ${ix} for ${icon}`);
  const [, values, note, input] = choice;
  return (
    <div className="example">
      <strong>{title}</strong>
      <div className="filters flex flex-wrap" role="group" aria-label={title}>
        {choices.map(([o], i) => (
          <button
            key={o}
            type="button"
            aria-pressed={ix === i}
            onClick={() => set(i)}
          >
            {o}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        {input && <div ref={inputs}>{children}</div>}
        <motion.div
          key={ix}
          initial={false}
          animate={{ opacity: reduced ? 1 : [.65, 1] }}
          transition={{ duration: .2 }}
          className="flow"
        >
          {labels.map((label, i) => (
            <span key={label}>
              {label}
              <b>{values[i]}</b>
            </span>
          ))}
        </motion.div>
        <p>{note}</p>
      </div>
    </div>
  );
}

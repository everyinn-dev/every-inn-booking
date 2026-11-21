import React from 'react';
import { activeSeason } from '../../data/season';

/** Deterministic flake spread (no Math.random → identical server/client markup). */
const FLAKES = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37 + 11) % 100,                 // % across the viewport
  size: 5 + ((i * 7) % 9),                   // px
  dur: 11 + ((i * 5) % 12),                  // s
  delay: -((i * 3) % 17),                    // s (negative = already falling on load)
  drift: ((i * 13) % 40) - 20,               // px sideways
}));

/**
 * Decorative seasonal layer. Renders nothing when the season is off.
 * Purely visual: aria-hidden, pointer-events none (see season-christmas.css).
 */
export default function SeasonLayer() {
  if (activeSeason() !== 'christmas') return null;
  return (
    <div className="season-layer" aria-hidden="true">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="season-flake"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            animationDuration: `${f.dur}s`,
            animationDelay: `${f.delay}s`,
            ['--drift' as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

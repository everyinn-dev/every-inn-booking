import React from 'react';
import { PremierIcon } from './PremierIcons';
import { PREMIER_HIGHLIGHTS, PREMIER_PERK, type PremierFeature } from '../data/premierRooms';

/** MP-4c: the one highlighted perk (day stays: free early check-in or late check-out up to 2 h). */
export function PremierPerk({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`pre-perk${compact ? ' is-compact' : ''}`} role="note">
      <span className="pre-perk-icon">
        <PremierIcon name="gift" size={22} />
      </span>
      <div>
        <p className="pre-perk-title">{PREMIER_PERK.title}</p>
        <p className="pre-perk-text">{PREMIER_PERK.text}</p>
        <p className="pre-perk-note">{PREMIER_PERK.note}</p>
      </div>
    </div>
  );
}

/** Icon + label chips (common amenities, location, a room's highlights). */
export function PremierFeatureList({ items, variant = 'grid', withNotes = false }: { items: PremierFeature[]; variant?: 'grid' | 'inline'; withNotes?: boolean }) {
  return (
    <ul className={`pre-feats pre-feats-${variant}`}>
      {items.map((f) => (
        <li key={f.label}>
          <span className="pre-feat-icon">
            <PremierIcon name={f.icon} size={18} />
          </span>
          <span className="pre-feat-text">
            <span>{f.label}</span>
            {withNotes && f.note && <small>{f.note}</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** MP-4c: the three Premier highlights (car pick-up, partner car park, own kitchen) as large icon tiles. */
export function PremierHighlights({ className }: { className?: string }) {
  return (
    <ul className={`pre-hl${className ? ` ${className}` : ''}`} aria-label="Điểm nổi bật Premier">
      {PREMIER_HIGHLIGHTS.map((f) => (
        <li key={f.label} className="pre-hl-item">
          <span className="pre-hl-icon">
            <PremierIcon name={f.icon} size={28} />
          </span>
          <span className="pre-hl-label">{f.label}</span>
          {f.note && <small className="pre-hl-note">{f.note}</small>}
        </li>
      ))}
    </ul>
  );
}

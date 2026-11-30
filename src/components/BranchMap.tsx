'use client';
import React, { useEffect, useRef, useState } from 'react';
import type { BranchInfo } from '../data/branches';

/**
 * Google Maps embed of one branch. The iframe is only created when the map is near the viewport (≈ 1 MB of
 * Google scripts — not paid by guests who never scroll there). Under the map: address + "Chỉ đường" (opens the
 * Maps app on phones).
 */
export default function BranchMap({ branch, title }: { branch: BranchInfo; title?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [load, setLoad] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || load) return;
    if (typeof IntersectionObserver === 'undefined') {
      setLoad(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setLoad(true);
          io.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [load]);

  return (
    <div className="bm">
      <div ref={ref} className="bm-frame">
        {load ? (
          <iframe
            key={branch.id}
            src={branch.embedUrl}
            style={{ border: 0 }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            title={title ?? `${branch.name} trên Google Maps`}
          />
        ) : (
          <div className="bm-placeholder" role="img" aria-label={`Bản đồ ${branch.name}`}>
            <span>Đang tải bản đồ…</span>
          </div>
        )}
      </div>
      <div className="bm-info">
        <div className="bm-text">
          <p className="bm-name">{branch.name}</p>
          <p className="bm-addr">{branch.address}</p>
          {branch.mapNote && <p className="bm-note">{branch.mapNote}</p>}
        </div>
        <a className="bm-go" href={branch.mapsUrl} target="_blank" rel="noopener noreferrer" aria-label={`Chỉ đường tới ${branch.name} trên Google Maps`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 11l18-8-8 18-2-8-8-2z" />
          </svg>
          Chỉ đường
        </a>
      </div>
    </div>
  );
}

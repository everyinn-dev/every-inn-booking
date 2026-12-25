'use client';
import React, { useState } from 'react';
import BranchMap from './BranchMap';
import { BRAND_PITCH, BRANCH_CBT, BRANCH_PXL, type BranchInfo } from '../data/branches';
import { DEFAULT_LOCALE, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';

/**
 * Home "Vị trí": one map at a time with a segmented switch between the branches (one iframe on the page, light on
 * phones). `showBranch2` = BRANCH2_ENABLED: with it off only Nguyễn Công Hoan is shown, without the switch.
 */
export default function Location({ showBranch2 = false, locale = DEFAULT_LOCALE }: { showBranch2?: boolean; locale?: string }) {
  const branches: BranchInfo[] = showBranch2 ? [BRANCH_PXL, BRANCH_CBT] : [BRANCH_PXL];
  const [active, setActive] = useState(0);
  const branch = branches[active] ?? BRANCH_PXL;
  const dayOnly = isDayStayOnlyLocale(locale);
  const dict = getDictionary(locale);

  return (
    <section id="location" className="map-section" aria-labelledby="map-heading">
      <div className="container">
        <div className="section-heading">
          <h2 id="map-heading">
            {dayOnly
              ? showBranch2
                ? dict.location.twoBranchesHeading
                : dict.location.oneBranchHeading
              : showBranch2
                ? 'Hai chi nhánh ở trung tâm'
                : 'Vị trí của chúng tôi'}
          </h2>
          <p>{dayOnly ? dict.rooms.brandPitch : BRAND_PITCH}</p>
        </div>

        {branches.length > 1 && (
          <div className="loc-switch" role="tablist" aria-label={dayOnly ? dict.location.selectBranchAria : 'Chọn chi nhánh'}>
            {branches.map((b, i) => {
              const locBranch = dayOnly ? (dict.rooms.branchAddresses[b.id] ?? b) : b;
              return (
                <button
                  key={b.id}
                  type="button"
                  role="tab"
                  id={`loc-tab-${b.id}`}
                  aria-selected={i === active}
                  aria-controls="loc-panel"
                  className={`loc-tab${i === active ? ' is-active' : ''}`}
                  onClick={() => setActive(i)}
                >
                  <span className="loc-tab-name">{locBranch.short}</span>
                  <span className="loc-tab-sub">{b.classes}</span>
                </button>
              );
            })}
          </div>
        )}

        <div id="loc-panel" role={branches.length > 1 ? 'tabpanel' : undefined} aria-labelledby={branches.length > 1 ? `loc-tab-${branch.id}` : undefined}>
          <BranchMap branch={branch} locale={locale} />
        </div>
      </div>
    </section>
  );
}

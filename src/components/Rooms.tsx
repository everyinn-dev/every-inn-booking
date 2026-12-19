import React from 'react';
import { ROOM_CLASSES, getRoomsByClass } from '../data/rooms';
import RoomCard from './RoomCard';
import { BRAND_PITCH, BRANCH_PXL, PREMIER, type BranchInfo } from '../data/branches';
import { PremierIcon } from './PremierIcons';
import { PREMIER_COMMON, PREMIER_ROOMS } from '../data/premierRooms';
import { PremierFeatureList, PremierHighlights, PremierPerk } from './PremierParts';
import PremierRoomCard from './PremierRoomCard';

const CLASS_META: Record<string, { tagline: string; badge: string | null }> = {
  Signature: { tagline: 'Không gian cao cấp, diện tích lớn, nhiều ánh sáng tự nhiên.', badge: 'Phổ biến nhất' },
  Haven: { tagline: 'Gọn gàng, sạch sẽ, đủ tiện nghi cho mọi hành trình.', badge: null },
};

/** RP-4: landing room id → its cheapest list price from Booking Core (absent = static class price). */
type FromPrices = Record<string, number>;
/** PC-3: landing room id → its promotion sticker from Booking Core ("-15%"); absent = none */
type Badges = Record<string, string>;

/** Which branch a class lives at — one quiet line under the class name. */
function BranchNote({ branch }: { branch: BranchInfo }) {
  return (
    <p className="branch-note">
      <PremierIcon name="pin" size={14} />
      <span>
        <strong>{branch.name}</strong> · {branch.street}
      </span>
    </p>
  );
}

function ClassBlock({ className, prices, originalPrices, badges }: { className: string; prices?: FromPrices; originalPrices?: FromPrices; badges?: Badges }) {
  const rooms = getRoomsByClass(className);
  const meta = CLASS_META[className] ?? { tagline: '', badge: null };
  return (
    <div className="room-class-block" id={`class-${className.toLowerCase()}`}>
      <div className="room-class-header">
        <div>
          <h3>
            {className}
            {meta.badge && <span className="class-badge" style={{ marginLeft: 8 }}>{meta.badge}</span>}
          </h3>
          <BranchNote branch={BRANCH_PXL} />
          <p>{meta.tagline}</p>
        </div>
      </div>
      <div className="room-grid">
        {rooms.map((room) => (
          <RoomCard key={room.id} room={room} fromPrice={prices?.[room.id]} originalFromPrice={originalPrices?.[room.id]} badge={badges?.[room.id]} />
        ))}
      </div>
    </div>
  );
}

/**
 * Premier (Every Inn Cầm Bá Thước): one intro card — name, branch, a short line and the three highlight tiles —
 * then the day-stay perk, the landscape studio cards S00–S03 and what every studio has.
 */
function PremierBlock({ prices, originalPrices, badges }: { prices?: FromPrices; originalPrices?: FromPrices; badges?: Badges }) {
  return (
    <div className="room-class-block" id="class-premier">
      <div className="pre-intro">
        <div className="pre-intro-head">
          <h3>
            {PREMIER.name}
            <span className="class-badge">Chi nhánh mới</span>
          </h3>
          <BranchNote branch={PREMIER.branch} />
          <p className="pre-intro-text">{PREMIER.tagline}</p>
        </div>
        <PremierHighlights className="pre-hl-min" />
      </div>
      <PremierPerk />
      <div className="pre-grid">
        {PREMIER_ROOMS.map((room, i) => (
          <PremierRoomCard key={room.id} room={room} priority={i === 0} fromPrice={prices?.[room.id]} originalFromPrice={originalPrices?.[room.id]} badge={badges?.[room.id]} />
        ))}
      </div>
      <div className="pre-common">
        <p className="pre-common-title">Mọi studio Premier đều có</p>
        <PremierFeatureList items={PREMIER_COMMON} />
      </div>
    </div>
  );
}

export default function Rooms({ showPremier = false, prices, originalPrices, badges }: { showPremier?: boolean; prices?: FromPrices; originalPrices?: FromPrices; badges?: Badges }) {
  return (
    <section id="rooms" className="room-classes" aria-labelledby="rooms-heading">
      <div className="container">
        <div className="section-heading">
          <h2 id="rooms-heading">Lựa chọn Hạng phòng dành cho bạn</h2>
          <p>
            {BRAND_PITCH}{' '}
            {showPremier ? 'Ba hạng phòng tại hai chi nhánh cho mọi nhu cầu lưu trú.' : 'Hai hạng phòng cho mọi nhu cầu lưu trú.'}
          </p>
        </div>
        <div id="rooms-root" aria-live="polite">
          {showPremier && <PremierBlock prices={prices} originalPrices={originalPrices} badges={badges} />}
          {ROOM_CLASSES.map((cls) => (
            <ClassBlock key={cls} className={cls} prices={prices} originalPrices={originalPrices} badges={badges} />
          ))}
        </div>
      </div>
    </section>
  );
}

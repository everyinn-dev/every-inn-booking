import React from 'react';
import { ROOM_CLASSES, getRoomsByClass } from '../data/rooms';
import RoomCard from './RoomCard';
import { PREMIER } from '../data/branches';
import { PREMIER_COMMON, PREMIER_ROOMS } from '../data/premierRooms';
import { PremierFeatureList, PremierHighlights, PremierPerk } from './PremierParts';
import PremierRoomCard from './PremierRoomCard';

const CLASS_META: Record<string, { tagline: string; badge: string | null }> = {
  Signature: { tagline: 'Không gian cao cấp, diện tích lớn, nhiều ánh sáng tự nhiên.', badge: 'Phổ biến nhất' },
  Haven: { tagline: 'Gọn gàng, sạch sẽ, đủ tiện nghi cho mọi hành trình.', badge: null },
};

/** RP-4: landing room id → its cheapest list price from Booking Core (absent = static class price). */
type FromPrices = Record<string, number>;

function ClassBlock({ className, prices }: { className: string; prices?: FromPrices }) {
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
          <p>{meta.tagline}</p>
        </div>
      </div>
      <div className="room-grid">
        {rooms.map((room) => (
          <RoomCard key={room.id} room={room} fromPrice={prices?.[room.id]} />
        ))}
      </div>
    </div>
  );
}

/**
 * MP-4c: Premier (Every Inn Cầm Bá Thước) — owner copy, the day-stay perk, landscape studio cards S00–S03, then what
 * every studio has. Rendered only when BRANCH2_ENABLED (prod off until go-live).
 */
function PremierBlock({ prices }: { prices?: FromPrices }) {
  return (
    <div className="room-class-block" id="class-premier">
      <div className="room-class-header">
        <div>
          <h3>
            {PREMIER.name}
            <span className="class-badge" style={{ marginLeft: 8 }}>Chi nhánh mới</span>
          </h3>
          <p>{PREMIER.tagline}</p>
        </div>
      </div>
      <PremierHighlights />
      <PremierPerk />
      <div className="pre-grid">
        {PREMIER_ROOMS.map((room, i) => (
          <PremierRoomCard key={room.id} room={room} priority={i === 0} fromPrice={prices?.[room.id]} />
        ))}
      </div>
      <div className="pre-common">
        <p className="pre-common-title">Mọi studio Premier đều có</p>
        <PremierFeatureList items={PREMIER_COMMON} />
      </div>
    </div>
  );
}

export default function Rooms({ showPremier = false, prices }: { showPremier?: boolean; prices?: FromPrices }) {
  return (
    <section id="rooms" className="room-classes" aria-labelledby="rooms-heading">
      <div className="container">
        <div className="section-heading">
          <h2 id="rooms-heading">Lựa chọn Hạng phòng dành cho bạn</h2>
          <p>
            {showPremier
              ? 'Không gian tối giản, ấm cúng và đủ tiện nghi. Ba dòng phòng tại hai chi nhánh cho mọi nhu cầu lưu trú.'
              : 'Không gian tối giản, ấm cúng và đủ tiện nghi. Hai dòng phòng cho mọi nhu cầu lưu trú.'}
          </p>
        </div>
        <div id="rooms-root" aria-live="polite">
          {showPremier && <PremierBlock prices={prices} />}
          {ROOM_CLASSES.map((cls) => (
            <ClassBlock key={cls} className={cls} prices={prices} />
          ))}
        </div>
      </div>
    </section>
  );
}

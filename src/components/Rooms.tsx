import React from 'react';
import { ROOM_CLASSES, getRoomsByClass } from '../data/rooms';
import RoomCard from './RoomCard';
import { PREMIER } from '../data/branches';

const CLASS_META: Record<string, { tagline: string; badge: string | null }> = {
  Signature: { tagline: 'Không gian cao cấp, diện tích lớn, nhiều ánh sáng tự nhiên.', badge: 'Phổ biến nhất' },
  Haven: { tagline: 'Gọn gàng, sạch sẽ, đủ tiện nghi cho mọi hành trình.', badge: null },
};

function ClassBlock({ className }: { className: string }) {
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
          <RoomCard key={room.id} room={room} />
        ))}
      </div>
    </div>
  );
}

/** MP-4: Premier (Every Inn Cầm Bá Thước) — text card until the room photos arrive; rendered only when BRANCH2_ENABLED. */
function PremierBlock() {
  return (
    <div className="room-class-block" id="class-premier">
      <div className="room-class-header">
        <div>
          <h3>
            {PREMIER.name}
            <span className="class-badge" style={{ marginLeft: 8 }}>Chi nhánh mới</span>
          </h3>
          <p>
            {PREMIER.tagline} <strong>{PREMIER.branch.name}</strong> — {PREMIER.branch.address}
          </p>
        </div>
      </div>
      <div className="room-card" style={{ padding: 'var(--sp-sm)' }}>
        <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, fontSize: 'var(--fz-sm)' }}>
          {PREMIER.highlights.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
        <p style={{ marginTop: 'var(--sp-xs)', fontSize: 'var(--fz-sm)', color: 'var(--c-gray-600)' }}>
          {PREMIER.rooms.map((r) => `${r.number} (tầng ${r.floor}, ${r.area} m² · ${r.note})`).join(' · ')}
        </p>
      </div>
    </div>
  );
}

export default function Rooms({ showPremier = false }: { showPremier?: boolean }) {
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
          {showPremier && <PremierBlock />}
          {ROOM_CLASSES.map((cls) => (
            <ClassBlock key={cls} className={cls} />
          ))}
        </div>
      </div>
    </section>
  );
}

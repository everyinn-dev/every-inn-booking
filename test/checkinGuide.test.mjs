/**
 * CI-2 — pure helpers of the guest check-in guide: countdown, arrival slots (30', VN time), prefilled chat message,
 * request status copy.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { arrivalSlots, countdownText, durationText, formatDoorCode, nextReveal, requestMessage, requestStatusText } from "../src/lib/booking/checkinGuide.ts";

const code = (over = {}) => ({ code: null, visible: false, visibleFrom: "2026-12-10T05:00:00.000Z", missing: false, custom: false, ...over });
const NOW = Date.parse("2026-12-10T03:40:00.000Z"); // 10:40 VN

describe("check-in guide helpers", () => {
  it("durationText", () => {
    assert.equal(durationText(30_000), "dưới 1 phút");
    assert.equal(durationText(5 * 60_000), "5 phút");
    assert.equal(durationText(80 * 60_000), "1 giờ 20 phút");
    assert.equal(durationText(26 * 3600_000), "1 ngày 2 giờ");
  });

  it("countdown points at the next hidden code; nothing when both visible or missing", () => {
    const page = { codes: { gate: code({ visibleFrom: "2026-12-10T05:00:00.000Z" }), room: code({ visibleFrom: "2026-12-10T06:45:00.000Z" }) } };
    assert.deepEqual(nextReveal(page, NOW), { part: "gate", atMs: Date.parse("2026-12-10T05:00:00.000Z") });
    assert.equal(countdownText(page, NOW), "Mã cổng hiện sau 1 giờ 20 phút");
    const gateOpen = { codes: { gate: code({ visible: true, code: "1#" }), room: code({ visibleFrom: "2026-12-10T06:45:00.000Z" }) } };
    assert.equal(countdownText(gateOpen, NOW), "Mã phòng hiện sau 3 giờ 5 phút");
    assert.equal(countdownText({ codes: { gate: code({ visible: true, code: "1#" }), room: code({ missing: true }) } }, NOW), null);
  });

  it("arrival slots: 30-minute steps after now, before check-in, VN labels", () => {
    const s = arrivalSlots(NOW, Date.parse("2026-12-10T05:00:00.000Z"));
    assert.deepEqual(s.map((x) => x.label), ["11:00 T5, 10/12", "11:30 T5, 10/12"]);
    assert.equal(s[0].iso, "2026-12-10T04:00:00.000Z");
    assert.deepEqual(arrivalSlots(NOW, NOW), []);
    assert.equal(arrivalSlots(NOW, NOW + 100 * 3600_000).length, 48);
  });

  it("prefilled chat message + status copy", () => {
    assert.equal(
      requestMessage("luggage", { code: "EI-1", roomNumber: "S00" }, "2026-12-10T04:00:00.000Z", " 2 vali "),
      "Chào Home, mình là khách đơn EI-1 phòng S00, mình đến sớm lúc 11:00 T5, 10/12 và muốn gửi đồ trước. 2 vali Home kiểm tra giúp mình nhé!",
    );
    assert.match(requestMessage("early_checkin", { code: "EI-1", roomNumber: "201" }, null, ""), /muốn check-in sớm\. Home/);
    assert.equal(requestStatusText("gate_opened"), "Home đã mở mã cổng cho bạn");
  });

  it("formatDoorCode appends # to gate/room passcodes without doubling", () => {
    assert.equal(formatDoorCode("123456"), "123456#");
    assert.equal(formatDoorCode("123456#"), "123456#");
    assert.equal(formatDoorCode(" 8899 "), "8899#");
    assert.equal(formatDoorCode(""), "");
    assert.equal(formatDoorCode("   "), "");
    const guideSrc = readFileSync(fileURLToPath(new URL("../src/components/checkin/GuidePage.tsx", import.meta.url)), "utf8");
    assert.match(guideSrc, /const displayCode = formatDoorCode\(v\.code\)/);
  });
});

/**
 * MP-4: server-side gate for the 2nd branch (Every Inn Cầm Bá Thước / Premier). When BRANCH2_ENABLED is off the
 * landing behaves exactly as a one-branch site even if Booking Core already sells prop-02: searches are pinned to
 * prop-01, the storefront is stripped of prop-02 and Premier, and a Premier room can not be held.
 */
import type { Storefront } from "@/shared/booking-kit/types";

export const FIRST_PROPERTY = "prop-01";
const PROPERTY_ID = /^[a-z0-9-]{1,64}$/;

/** A room of another branch than the first one (propertyId when Core sends it, else the class / id). */
export function isBranch2Room(room: { id: string; propertyId?: string; roomClass?: string }): boolean {
  if (room.propertyId) return room.propertyId !== FIRST_PROPERTY;
  return room.roomClass === "premier" || room.id.startsWith("premier-");
}

/** The propertyId to send to Core /availability/search: pinned to prop-01 when the flag is off. */
export function searchPropertyId(branch2On: boolean, requested: unknown): string | undefined {
  if (!branch2On) return FIRST_PROPERTY;
  return typeof requested === "string" && requested !== "all" && PROPERTY_ID.test(requested) ? requested : undefined;
}

/** Storefront as the landing may show it. Returns the same object when the flag is on. */
export function gateStorefront<T extends Partial<Storefront>>(sf: T, branch2On: boolean): T {
  if (branch2On || !sf) return sf;
  const rates = sf.rates ? { ...sf.rates } : sf.rates;
  if (rates && "premier" in rates) delete (rates as Record<string, unknown>).premier;
  return {
    ...sf,
    ...(sf.rooms ? { rooms: sf.rooms.filter((r) => !isBranch2Room(r)) } : {}),
    ...(sf.properties ? { properties: sf.properties.filter((p) => p.id === FIRST_PROPERTY) } : {}),
    ...(rates ? { rates } : {}),
    ...(sf.extraGuest ? { extraGuest: { ...sf.extraGuest, roomClasses: sf.extraGuest.roomClasses.filter((c) => c !== "premier") } } : {}),
    // RP-4: per-room prices of 2nd-branch rooms stay hidden too
    ...(sf.roomRates && sf.rooms
      ? { roomRates: Object.fromEntries(Object.entries(sf.roomRates).filter(([id]) => !sf.rooms!.some((r) => r.id === id && isBranch2Room(r)) && !id.startsWith("premier-"))) }
      : {}),
  };
}

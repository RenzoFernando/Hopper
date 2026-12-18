import { z } from "zod";
import { DEFAULT_ROOM_MAX_BYTES, DEFAULT_ROOM_MAX_FILE_BYTES, DEFAULT_ROOM_MAX_ITEMS, MAX_ACTIVE_ROOMS, ROOM_INACTIVITY_SECONDS, ROOM_LIFETIME_MINUTES } from "../lib/constants.ts";
import type { D1Database, Env } from "../types/env.ts";

export const roomLimitsSchema = z.strictObject({
  maxRooms: z.int().min(1).max(12),
  lifetimeMinutes: z.int().min(1).max(60),
  inactivityMinutes: z.int().min(1).max(60),
  maxFileBytes: z.int().min(1).max(512 * 1024 ** 2),
  maxBytes: z.int().min(1).max(1024 ** 3),
  maxItems: z.int().min(1).max(100)
}).refine((limits) => limits.inactivityMinutes <= limits.lifetimeMinutes, {
  message: "La inactividad no puede superar la duración de la sala."
}).refine((limits) => limits.maxFileBytes <= limits.maxBytes, {
  message: "El tamaño por archivo no puede superar el espacio de la sala."
});

type RoomLimits = z.infer<typeof roomLimitsSchema>;

export async function readRoomLimits(db: D1Database) {
  return db.prepare(`
    SELECT max_rooms AS maxRooms, lifetime_minutes AS lifetimeMinutes, inactivity_minutes AS inactivityMinutes,
           max_file_bytes AS maxFileBytes, max_bytes AS maxBytes, max_items AS maxItems
    FROM room_limits WHERE id = 1
  `).first<RoomLimits>();
}

function configuredLimit(value: string | undefined, fallback: number) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number > 0 ? Math.min(number, fallback) : fallback;
}

export async function getRoomLimits(env: Env): Promise<RoomLimits> {
  const saved = await readRoomLimits(env.DB);
  if (saved) return saved;

  const maxBytes = configuredLimit(env.ROOM_MAX_BYTES, DEFAULT_ROOM_MAX_BYTES);
  return {
    maxRooms: MAX_ACTIVE_ROOMS,
    lifetimeMinutes: ROOM_LIFETIME_MINUTES,
    inactivityMinutes: ROOM_INACTIVITY_SECONDS / 60,
    maxBytes,
    maxFileBytes: Math.min(configuredLimit(env.ROOM_MAX_FILE_BYTES, DEFAULT_ROOM_MAX_FILE_BYTES), maxBytes),
    maxItems: configuredLimit(env.ROOM_MAX_ITEMS, DEFAULT_ROOM_MAX_ITEMS)
  };
}

export async function saveRoomLimits(db: D1Database, limits: RoomLimits) {
  await db.prepare(`
    INSERT INTO room_limits (id, max_rooms, lifetime_minutes, inactivity_minutes, max_file_bytes, max_bytes, max_items)
    VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6)
    ON CONFLICT(id) DO UPDATE SET
      max_rooms = excluded.max_rooms, lifetime_minutes = excluded.lifetime_minutes,
      inactivity_minutes = excluded.inactivity_minutes, max_file_bytes = excluded.max_file_bytes,
      max_bytes = excluded.max_bytes, max_items = excluded.max_items
  `).bind(limits.maxRooms, limits.lifetimeMinutes, limits.inactivityMinutes, limits.maxFileBytes, limits.maxBytes, limits.maxItems).run();
}

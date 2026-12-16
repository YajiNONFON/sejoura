import { z } from "zod";
import { MAX_FLOOR, MAX_RATE, MIN_RATE, ROOM_NUMBER_PATTERN } from "../domain/rooms";

const number = z.string().trim().regex(ROOM_NUMBER_PATTERN, "Numéro : 1 à 10 lettres, chiffres ou tirets.");
const type = z.enum(["STANDARD", "CONFORT", "SUITE"]);
const state = z.enum(["LIBRE", "OCCUPEE", "A_NETTOYER", "MAINTENANCE"]);
const floor = z.coerce.number().int("Étage : nombre entier.").min(0, "Étage : 0 minimum.").max(MAX_FLOOR, `Étage : ${MAX_FLOOR} maximum.`);
const rate = z.coerce.number().int("Tarif : nombre entier de FCFA.").min(MIN_RATE, `Tarif : ${MIN_RATE} FCFA minimum.`).max(MAX_RATE, "Tarif trop élevé.");

export const createRoomDto = z.strictObject({ number, type, floor, rate });
export const updateRoomDto = z
  .strictObject({ roomId: z.uuid(), number: number.optional(), type: type.optional(), floor: floor.optional() })
  .refine((v) => v.number !== undefined || v.type !== undefined || v.floor !== undefined, { message: "Aucune modification demandée." });
export const changeRateDto = z.strictObject({ roomId: z.uuid(), rate });
export const changeStateDto = z.strictObject({ roomId: z.uuid(), state });
export const roomFilterDto = z.strictObject({ type: type.optional(), state: state.optional(), floor: floor.optional() });

export type RoomFilter = z.output<typeof roomFilterDto>;

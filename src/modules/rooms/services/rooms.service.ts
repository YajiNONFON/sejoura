import { getDb, type Db } from "@/shared/db";
import { getClock } from "@/shared/clock";
import { conflict, forbidden, notFound } from "@/shared/errors";
import type { RequestMeta } from "@/shared/security/hash";
import { authorize, can, parseRole, recordAudit, recordAuditSafely, sessionRole, type PlatformContext, type Session } from "@/modules/auth";
import { checkTransition, type TransitionOrigin } from "../domain/transitions";
import { isBookable } from "../domain/rooms";
import { changeRateDto, changeStateDto, createRoomDto, roomFilterDto, updateRoomDto } from "../dto";
import { roomRepository } from "../repositories/room.repository";
import type { PlatformRoomCounters, RoomState, RoomType, RoomView } from "../types";
import { parseInput } from "./parse";

function member(session: Session) {
  if (session.kind !== "MEMBER") throw forbidden();
  return session;
}

type RoomRow = { id: string; number: string; type: RoomType; floor: number; rate: number; state: RoomState };

/** Construit la vue : le montant n'est inclus que si le rôle a le droit de le voir. */
function toView(row: RoomRow, canSeeRate: boolean): RoomView {
  const base: RoomView = { id: row.id, number: row.number, type: row.type, floor: row.floor, state: row.state };
  return canSeeRate ? { ...base, rate: row.rate } : base;
}

function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; message?: string; cause?: { code?: string } };
  return err?.code === "P2002" || err?.cause?.code === "23505" || /unique constraint|duplicate key/i.test(err?.message ?? "");
}

export async function listRooms(session: Session, input: unknown = {}, meta?: RequestMeta): Promise<RoomView[]> {
  await authorize(session, "rooms.list", meta);
  const s = member(session);
  const filter = parseInput(roomFilterDto, input);
  const rows = await roomRepository.list(getDb(), s.organizationId, filter);
  const canSeeRate = can(sessionRole(session), "rooms.viewRate");
  return rows.map((r) => toView(r, canSeeRate));
}

/** Chambres réservables (hors maintenance) : base des disponibilités du Planning (CA-M2-1). */
export async function listBookableRooms(session: Session, meta?: RequestMeta): Promise<RoomView[]> {
  await authorize(session, "rooms.availability", meta);
  const s = member(session);
  const rows = await roomRepository.listBookable(getDb(), s.organizationId);
  return rows.map((r) => toView(r, true));
}

/** À appeler par le module reservations avant de réserver : maintenance = 409 (CA-M2-2). */
export async function assertRoomBookable(db: Db, organizationId: string, roomId: string): Promise<void> {
  const room = await roomRepository.findById(db, organizationId, roomId);
  if (!room) throw notFound();
  if (!isBookable(room.state)) throw conflict("Cette chambre est en maintenance : elle n'est pas réservable.");
}

export async function createRoom(session: Session, input: unknown, meta?: RequestMeta): Promise<{ id: string }> {
  await authorize(session, "rooms.create", meta);
  const s = member(session);
  const dto = parseInput(createRoomDto, input);
  try {
    return await getDb().$transaction(async (tx) => {
      const room = await roomRepository.create(tx, { organizationId: s.organizationId, ...dto });
      await recordAudit(tx, { action: "room.create", session, entityType: "room", entityId: room.id, metadata: { number: dto.number, type: dto.type, floor: dto.floor }, meta });
      return { id: room.id };
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Ce numéro de chambre existe déjà.");
    throw e;
  }
}

export async function updateRoom(session: Session, input: unknown, meta?: RequestMeta): Promise<void> {
  await authorize(session, "rooms.update", meta);
  const s = member(session);
  const dto = parseInput(updateRoomDto, input);
  try {
    await getDb().$transaction(async (tx) => {
      const room = await roomRepository.findById(tx, s.organizationId, dto.roomId);
      if (!room) throw notFound();
      await roomRepository.update(tx, room.id, { number: dto.number, type: dto.type, floor: dto.floor }, getClock().now());
      await recordAudit(tx, {
        action: "room.update", session, entityType: "room", entityId: room.id,
        metadata: { ...(dto.number !== undefined ? { number: dto.number } : {}), ...(dto.type ? { type: dto.type } : {}), ...(dto.floor !== undefined ? { floor: dto.floor } : {}) },
        meta,
      });
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict("Ce numéro de chambre existe déjà.");
    throw e;
  }
}

/** Tarif : Directeur seul (CA-M2-3). Un refus est journalisé par `authorize`. */
export async function changeRate(session: Session, input: unknown, meta?: RequestMeta): Promise<void> {
  await authorize(session, "rooms.changeRate", meta);
  const s = member(session);
  const dto = parseInput(changeRateDto, input);
  await getDb().$transaction(async (tx) => {
    const room = await roomRepository.findById(tx, s.organizationId, dto.roomId);
    if (!room) throw notFound();
    if (room.rate === dto.rate) throw conflict("Le tarif est déjà celui-ci.");
    await roomRepository.setRate(tx, room.id, dto.rate, getClock().now());
    await recordAudit(tx, { action: "room.rate_change", session, entityType: "room", entityId: room.id, metadata: { number: room.number, from: room.rate, to: dto.rate }, meta });
  });
}

async function applyTransition(tx: Db, session: Session, organizationId: string, roomId: string, to: RoomState, origin: TransitionOrigin, meta?: RequestMeta) {
  const room = await roomRepository.findById(tx, organizationId, roomId);
  if (!room) throw notFound();
  const role = origin === "manual" ? parseRole(sessionRole(session)) : undefined;
  const verdict = checkTransition(room.state, to, origin, role);
  if (!verdict.ok) {
    if (verdict.reason === "FORBIDDEN") {
      await recordAuditSafely({ action: "security.access_denied", outcome: "DENIED", session, metadata: { action: "rooms.changeState" }, meta });
      throw forbidden();
    }
    throw conflict("Ce changement d'état n'est pas possible depuis l'état actuel.");
  }
  const ok = await roomRepository.transition(tx, organizationId, room.id, room.state, to, getClock().now());
  if (!ok) throw conflict("L'état de la chambre vient de changer. Actualisez la page.");
  await recordAudit(tx, { action: "room.state_change", session, entityType: "room", entityId: room.id, metadata: { number: room.number, from: room.state, to, origin }, meta });
}

/** Changement d'état par une personne : Ménage (nettoyage) et Directeur (maintenance aussi). */
export async function changeRoomState(session: Session, input: unknown, meta?: RequestMeta): Promise<void> {
  await authorize(session, "rooms.changeState", meta);
  const s = member(session);
  const dto = parseInput(changeStateDto, input);
  await getDb().$transaction((tx) => applyTransition(tx, session, s.organizationId, dto.roomId, dto.state, "manual", meta));
}

/** Pour le module stays : arrivée (occupée) et départ (à nettoyer), dans la transaction du séjour. */
export async function setRoomStateFromStay(tx: Db, session: Session, roomId: string, to: "OCCUPEE" | "A_NETTOYER", meta?: RequestMeta): Promise<void> {
  const s = member(session);
  await applyTransition(tx, session, s.organizationId, roomId, to, "stay", meta);
}

/** Agrégats seulement, réservés à l'administrateur de la plateforme (SEC-A11). Aucune donnée de chambre individuelle. */
export async function getPlatformCounters(ctx: PlatformContext): Promise<PlatformRoomCounters[]> {
  if (!ctx || typeof ctx.userId !== "string") throw forbidden();
  const rows = await roomRepository.countsByOrganizationAndState(getDb());
  const out = new Map<string, PlatformRoomCounters>();
  for (const r of rows) {
    const entry = out.get(r.organizationId) ?? { organizationId: r.organizationId, total: 0, byState: { LIBRE: 0, OCCUPEE: 0, A_NETTOYER: 0, MAINTENANCE: 0 } };
    entry.byState[r.state] += r._count._all;
    entry.total += r._count._all;
    out.set(r.organizationId, entry);
  }
  return [...out.values()];
}

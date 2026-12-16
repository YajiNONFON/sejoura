import { describe, expect, it } from "vitest";
import {
  assertRoomBookable, changeRate, changeRoomState, createRoom, getPlatformCounters, listBookableRooms, listRooms, setRoomStateFromStay, updateRoom,
} from "../../index";
import { requirePlatformAdmin } from "@/modules/auth";
import { getDb } from "@/shared/db";
import { admin, adminSession, auditRows, makeMember, makeOrg, makePlatformAdmin, makeRoom, memberSession } from "#tests/setup/factory";
import { statusOf } from "#tests/setup/helpers";

async function hotel(name = "Hôtel chambres") {
  const org = await makeOrg(name);
  const dir = await makeMember(org.id, "DIRECTOR");
  const rec = await makeMember(org.id, "RECEPTION");
  const men = await makeMember(org.id, "HOUSEKEEPING");
  return { org, sDir: memberSession(dir, name), sRec: memberSession(rec, name), sMen: memberSession(men, name) };
}
const row = async (id: string) => (await admin((c) => c.query("SELECT number, type, floor, rate, state FROM room WHERE id = $1", [id]))).rows[0];

describe("CA-M2-1 une chambre en maintenance quitte les disponibilités", () => {
  it("passer en maintenance retire la chambre de la liste des chambres réservables ; la remise en service la rétablit", async () => {
    const h = await hotel();
    const a = await makeRoom(h.org.id, { number: "A1" });
    await makeRoom(h.org.id, { number: "B1" });
    expect((await listBookableRooms(h.sRec)).map((r) => r.number).sort()).toEqual(["A1", "B1"]);
    await changeRoomState(h.sDir, { roomId: a.id, state: "MAINTENANCE" });
    expect((await listBookableRooms(h.sRec)).map((r) => r.number)).toEqual(["B1"]);
    expect((await listRooms(h.sRec)).map((r) => r.number).sort()).toEqual(["A1", "B1"]); // toujours listée, mais pas réservable
    await changeRoomState(h.sDir, { roomId: a.id, state: "LIBRE" });
    expect((await listBookableRooms(h.sRec)).map((r) => r.number).sort()).toEqual(["A1", "B1"]);
  });
  it("seul le Directeur met en maintenance, et l'entrée comme la sortie sont journalisées", async () => {
    const h = await hotel();
    const r = await makeRoom(h.org.id);
    expect(await statusOf(changeRoomState(h.sMen, { roomId: r.id, state: "MAINTENANCE" }))).toBe(403);
    expect(await statusOf(changeRoomState(h.sRec, { roomId: r.id, state: "MAINTENANCE" }))).toBe(403);
    expect((await row(r.id)).state).toBe("LIBRE");
    await changeRoomState(h.sDir, { roomId: r.id, state: "MAINTENANCE" });
    await changeRoomState(h.sDir, { roomId: r.id, state: "LIBRE" });
    const logs = await auditRows("organization_id = $1 AND action = 'room.state_change' AND entity_id = $2", [h.org.id, r.id]);
    expect(logs.map((l) => l.metadata)).toEqual([{ number: expect.any(String), from: "LIBRE", to: "MAINTENANCE", origin: "manual" }, { number: expect.any(String), from: "MAINTENANCE", to: "LIBRE", origin: "manual" }]);
    expect(logs.every((l) => l.category === "ROOM" && l.outcome === "SUCCESS")).toBe(true);
  });
});

describe("CA-M2-2 (règle côté chambres) une chambre en maintenance n'est pas réservable : 409", () => {
  it("assertRoomBookable renvoie 409 en maintenance, 404 pour un autre hôtel, passe pour les autres états", async () => {
    const h = await hotel();
    const other = await hotel("Autre hôtel");
    const maint = await makeRoom(h.org.id, { state: "MAINTENANCE" });
    const dirty = await makeRoom(h.org.id, { state: "A_NETTOYER" });
    const occupied = await makeRoom(h.org.id, { state: "OCCUPEE" });
    const db = getDb();
    expect(await statusOf(assertRoomBookable(db, h.org.id, maint.id))).toBe(409);
    expect(await statusOf(assertRoomBookable(db, h.org.id, dirty.id))).toBe("ok");
    expect(await statusOf(assertRoomBookable(db, h.org.id, occupied.id))).toBe("ok");
    expect(await statusOf(assertRoomBookable(db, other.org.id, maint.id))).toBe(404);
  });
});

describe("CA-M2-3 le tarif ne se modifie que par le Directeur", () => {
  it("la Réception reçoit 403, le tarif est inchangé, le refus est journalisé", async () => {
    const h = await hotel();
    const r = await makeRoom(h.org.id, { rate: 30000 });
    expect(await statusOf(changeRate(h.sRec, { roomId: r.id, rate: 99999 }))).toBe(403);
    expect(await statusOf(changeRate(h.sMen, { roomId: r.id, rate: 99999 }))).toBe(403);
    expect((await row(r.id)).rate).toBe(30000);
    const denied = await auditRows("organization_id = $1 AND action = 'security.access_denied' AND metadata->>'action' = 'rooms.changeRate'", [h.org.id]);
    expect(denied.map((d) => d.actor_role).sort()).toEqual(["HOUSEKEEPING", "RECEPTION"]);
  });
  it("le Directeur modifie le tarif : ancien et nouveau tarif dans l'audit", async () => {
    const h = await hotel();
    const r = await makeRoom(h.org.id, { rate: 30000 });
    await changeRate(h.sDir, { roomId: r.id, rate: "45000" });
    expect((await row(r.id)).rate).toBe(45000);
    const logs = await auditRows("organization_id = $1 AND action = 'room.rate_change'", [h.org.id]);
    expect(logs[0]?.metadata).toEqual({ number: expect.any(String), from: 30000, to: 45000 });
    expect(await statusOf(changeRate(h.sDir, { roomId: r.id, rate: 45000 }))).toBe(409);
  });
  it("tarif invalide : 400 ; chambre d'un autre hôtel : 404", async () => {
    const h = await hotel();
    const other = await hotel("Autre");
    const mine = await makeRoom(h.org.id);
    const theirs = await makeRoom(other.org.id, { rate: 20000 });
    expect(await statusOf(changeRate(h.sDir, { roomId: mine.id, rate: 0 }))).toBe(400);
    expect(await statusOf(changeRate(h.sDir, { roomId: theirs.id, rate: 50000 }))).toBe(404);
    expect((await row(theirs.id)).rate).toBe(20000);
  });
});

describe("CA-M2-5 le Ménage ne voit aucun montant", () => {
  it("le Ménage reçoit des chambres sans la propriété rate ; Directeur et Réception la reçoivent", async () => {
    const h = await hotel();
    await makeRoom(h.org.id, { rate: 33000 });
    const forMen = await listRooms(h.sMen);
    expect(forMen).toHaveLength(1);
    expect("rate" in forMen[0]!).toBe(false);
    expect(JSON.stringify(forMen)).not.toContain("33000");
    expect((await listRooms(h.sRec))[0]?.rate).toBe(33000);
    expect((await listRooms(h.sDir))[0]?.rate).toBe(33000);
  });
});

describe("transitions d'état par le service", () => {
  it("le Ménage fait libre ↔ à nettoyer ; Réception : 403 ; transitions interdites : 409", async () => {
    const h = await hotel();
    const r = await makeRoom(h.org.id);
    await changeRoomState(h.sMen, { roomId: r.id, state: "A_NETTOYER" });
    expect((await row(r.id)).state).toBe("A_NETTOYER");
    await changeRoomState(h.sMen, { roomId: r.id, state: "LIBRE" });
    expect(await statusOf(changeRoomState(h.sRec, { roomId: r.id, state: "A_NETTOYER" }))).toBe(403);
    expect(await statusOf(changeRoomState(h.sDir, { roomId: r.id, state: "OCCUPEE" }))).toBe(409); // jamais à la main
    expect(await statusOf(changeRoomState(h.sMen, { roomId: r.id, state: "LIBRE" }))).toBe(409); // déjà libre
    expect((await row(r.id)).state).toBe("LIBRE");
  });
  it("une chambre occupée ne se modifie pas à la main", async () => {
    const h = await hotel();
    const r = await makeRoom(h.org.id, { state: "OCCUPEE" });
    for (const to of ["LIBRE", "A_NETTOYER", "MAINTENANCE"] as const) expect(await statusOf(changeRoomState(h.sDir, { roomId: r.id, state: to }))).toBe(409);
  });
  it("deux changements simultanés depuis le même état : un seul aboutit", async () => {
    const h = await hotel();
    const r = await makeRoom(h.org.id, { state: "A_NETTOYER" });
    const results = await Promise.allSettled([
      changeRoomState(h.sMen, { roomId: r.id, state: "LIBRE" }),
      changeRoomState(h.sDir, { roomId: r.id, state: "MAINTENANCE" }),
    ]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });
  it("cycle d'un séjour côté chambre : libre → occupée → à nettoyer (départ) → libre (Ménage)", async () => {
    const h = await hotel();
    const r = await makeRoom(h.org.id);
    await getDb().$transaction((tx) => setRoomStateFromStay(tx, h.sRec, r.id, "OCCUPEE"));
    expect((await row(r.id)).state).toBe("OCCUPEE");
    await getDb().$transaction((tx) => setRoomStateFromStay(tx, h.sRec, r.id, "A_NETTOYER"));
    await changeRoomState(h.sMen, { roomId: r.id, state: "LIBRE" });
    expect((await row(r.id)).state).toBe("LIBRE");
    const origins = (await auditRows("organization_id = $1 AND action = 'room.state_change'", [h.org.id])).map((l) => l.metadata.origin);
    expect(origins).toEqual(["stay", "stay", "manual"]);
  });
  it("une arrivée sur une chambre en maintenance est refusée (409), une chambre déjà occupée aussi", async () => {
    const h = await hotel();
    const maint = await makeRoom(h.org.id, { state: "MAINTENANCE" });
    const occ = await makeRoom(h.org.id, { state: "OCCUPEE" });
    expect(await statusOf(getDb().$transaction((tx) => setRoomStateFromStay(tx, h.sRec, maint.id, "OCCUPEE")))).toBe(409);
    expect(await statusOf(getDb().$transaction((tx) => setRoomStateFromStay(tx, h.sRec, occ.id, "OCCUPEE")))).toBe(409);
  });
  it("l'acte et sa trace sont atomiques : si l'audit échoue, l'état ne change pas", async () => {
    const h = await hotel();
    const r = await makeRoom(h.org.id);
    await expect(
      getDb().$transaction(async (tx) => {
        await setRoomStateFromStay(tx, h.sRec, r.id, "OCCUPEE");
        throw new Error("échec simulé");
      }),
    ).rejects.toThrow();
    expect((await row(r.id)).state).toBe("LIBRE");
    expect(await auditRows("organization_id = $1 AND action = 'room.state_change'", [h.org.id])).toHaveLength(0);
  });
});

describe("création et modification (Directeur)", () => {
  it("crée une chambre, journalisée ; numéro en double : 409 ; Réception et Ménage : 403", async () => {
    const h = await hotel();
    const out = await createRoom(h.sDir, { number: "101", type: "CONFORT", floor: "1", rate: "35000" });
    expect(await row(out.id)).toMatchObject({ number: "101", type: "CONFORT", floor: 1, rate: 35000, state: "LIBRE" });
    expect(await statusOf(createRoom(h.sDir, { number: "101", type: "SUITE", floor: 2, rate: 60000 }))).toBe(409);
    expect(await statusOf(createRoom(h.sRec, { number: "102", type: "SUITE", floor: 2, rate: 60000 }))).toBe(403);
    expect(await statusOf(createRoom(h.sMen, { number: "103", type: "SUITE", floor: 2, rate: 60000 }))).toBe(403);
    expect(await auditRows("organization_id = $1 AND action = 'room.create'", [h.org.id])).toHaveLength(1);
  });
  it("un même numéro peut exister dans deux hôtels", async () => {
    const a = await hotel("Hôtel A");
    const b = await hotel("Hôtel B");
    expect(await statusOf(createRoom(a.sDir, { number: "101", type: "STANDARD", floor: 1, rate: 20000 }))).toBe("ok");
    expect(await statusOf(createRoom(b.sDir, { number: "101", type: "STANDARD", floor: 1, rate: 20000 }))).toBe("ok");
  });
  it("modifie numéro, type, étage ; numéro déjà pris : 409 ; Réception : 403", async () => {
    const h = await hotel();
    const r1 = await makeRoom(h.org.id, { number: "201" });
    await makeRoom(h.org.id, { number: "202" });
    await updateRoom(h.sDir, { roomId: r1.id, type: "SUITE", floor: "2" });
    expect(await row(r1.id)).toMatchObject({ number: "201", type: "SUITE", floor: 2 });
    expect(await statusOf(updateRoom(h.sDir, { roomId: r1.id, number: "202" }))).toBe(409);
    expect(await statusOf(updateRoom(h.sRec, { roomId: r1.id, floor: 3 }))).toBe(403);
    expect((await row(r1.id)).floor).toBe(2);
  });
});

describe("SEC-03 / SEC-05 / SEC-01 sur les chambres", () => {
  it("un Directeur ne voit, ne modifie et ne change l'état que de son hôtel : 404, base inchangée", async () => {
    const a = await hotel("A");
    const b = await hotel("B");
    const theirs = await makeRoom(b.org.id, { number: "B-1", rate: 20000 });
    expect((await listRooms(a.sDir)).some((r) => r.number === "B-1")).toBe(false);
    expect(await statusOf(updateRoom(a.sDir, { roomId: theirs.id, floor: 5 }))).toBe(404);
    expect(await statusOf(changeRoomState(a.sDir, { roomId: theirs.id, state: "MAINTENANCE" }))).toBe(404);
    expect(await row(theirs.id)).toMatchObject({ floor: 1, state: "LIBRE", rate: 20000 });
  });
  it("champs injectés (organizationId, state, rate) : 400, rien n'est créé ni modifié", async () => {
    const h = await hotel();
    const other = await makeOrg("Autre");
    expect(await statusOf(createRoom(h.sDir, { number: "X1", type: "STANDARD", floor: 1, rate: 20000, organizationId: other.id }))).toBe(400);
    expect(await statusOf(createRoom(h.sDir, { number: "X2", type: "STANDARD", floor: 1, rate: 20000, state: "MAINTENANCE" }))).toBe(400);
    const r = await makeRoom(h.org.id);
    expect(await statusOf(updateRoom(h.sDir, { roomId: r.id, floor: 2, rate: 1 }))).toBe(400);
    expect(await statusOf(listRooms(h.sDir, { type: "SUITE", organizationId: other.id }))).toBe(400);
    const n = await admin((c) => c.query("SELECT count(*)::int AS n FROM room WHERE number IN ('X1','X2')"));
    expect(n.rows[0].n).toBe(0);
  });
  it("l'administrateur de la plateforme n'a aucun accès aux chambres d'un hôtel", async () => {
    const h = await hotel();
    const r = await makeRoom(h.org.id);
    const a = adminSession(await makePlatformAdmin());
    expect(await statusOf(listRooms(a))).toBe(403);
    expect(await statusOf(createRoom(a, { number: "Z1", type: "STANDARD", floor: 1, rate: 20000 }))).toBe(403);
    expect(await statusOf(changeRate(a, { roomId: r.id, rate: 99999 }))).toBe(403);
    expect(await statusOf(changeRoomState(a, { roomId: r.id, state: "MAINTENANCE" }))).toBe(403);
  });
  it("la liste filtre par type, état et étage", async () => {
    const h = await hotel();
    await makeRoom(h.org.id, { number: "1", type: "SUITE", floor: 1, state: "LIBRE" });
    await makeRoom(h.org.id, { number: "2", type: "STANDARD", floor: 2, state: "MAINTENANCE" });
    expect((await listRooms(h.sDir, { type: "SUITE" })).map((r) => r.number)).toEqual(["1"]);
    expect((await listRooms(h.sDir, { state: "MAINTENANCE" })).map((r) => r.number)).toEqual(["2"]);
    expect((await listRooms(h.sDir, { floor: "2" })).map((r) => r.number)).toEqual(["2"]);
    expect(await listRooms(h.sDir, { floor: 9 })).toEqual([]);
  });
});

describe("SEC-A11 agrégats de plateforme pour les chambres", () => {
  it("sans jeton de plateforme : refus ; avec jeton : seulement des comptages par établissement", async () => {
    const h = await hotel("Compteurs");
    await makeRoom(h.org.id, { state: "LIBRE" });
    await makeRoom(h.org.id, { state: "MAINTENANCE" });
    // @ts-expect-error appel volontairement sans jeton
    expect(await statusOf(getPlatformCounters(undefined))).toBe(403);
    expect(await statusOf(requirePlatformAdmin(h.sDir))).toBe(403);
    const ctx = await requirePlatformAdmin(adminSession(await makePlatformAdmin()));
    const mine = (await getPlatformCounters(ctx)).find((c) => c.organizationId === h.org.id);
    expect(mine).toEqual({ organizationId: h.org.id, total: 2, byState: { LIBRE: 1, OCCUPEE: 0, A_NETTOYER: 0, MAINTENANCE: 1 } });
    expect(Object.keys(mine!).sort()).toEqual(["byState", "organizationId", "total"]); // aucun numéro, tarif ni donnée personnelle
  });
});

import { mutationContext, pageGuard, readContext, toResult, type ActionResult } from "@/modules/auth";
import { changeRate, changeRoomState, createRoom, listRooms, updateRoom } from "../services/rooms.service";

const KNOWN_FILTERS = ["type", "state", "floor"] as const;

export async function roomsPageController(searchParams: Record<string, string | string[] | undefined>) {
  return pageGuard(async () => {
    const { session, meta } = await readContext();
    // Seuls les filtres connus et non vides sont transmis ; le reste de l'adresse est ignoré.
    const filter = Object.fromEntries(KNOWN_FILTERS.flatMap((k) => (typeof searchParams[k] === "string" && searchParams[k] !== "" ? [[k, searchParams[k]]] : [])));
    const rooms = await listRooms(session, filter, meta);
    return { session, rooms };
  });
}

export async function createRoomController(fd: FormData): Promise<ActionResult> {
  return toResult(async () => {
    const { session, meta } = await mutationContext();
    await createRoom(session, { number: fd.get("number") ?? "", type: fd.get("type") ?? "", floor: fd.get("floor") ?? "", rate: fd.get("rate") ?? "" }, meta);
    return null;
  });
}

export async function updateRoomController(fd: FormData): Promise<ActionResult> {
  return toResult(async () => {
    const { session, meta } = await mutationContext();
    await updateRoom(session, { roomId: fd.get("roomId") ?? "", number: fd.get("number") ?? "", type: fd.get("type") ?? "", floor: fd.get("floor") ?? "" }, meta);
    return null;
  });
}

export async function changeRateController(fd: FormData): Promise<ActionResult> {
  return toResult(async () => {
    const { session, meta } = await mutationContext();
    await changeRate(session, { roomId: fd.get("roomId") ?? "", rate: fd.get("rate") ?? "" }, meta);
    return null;
  });
}

export async function changeStateController(fd: FormData): Promise<ActionResult> {
  return toResult(async () => {
    const { session, meta } = await mutationContext();
    await changeRoomState(session, { roomId: fd.get("roomId") ?? "", state: fd.get("state") ?? "" }, meta);
    return null;
  });
}

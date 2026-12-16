// Interface publique du module rooms : les autres modules n'importent que ce fichier.
export type { RoomView, RoomType, RoomState, PlatformRoomCounters } from "./types";
export { ROOM_TYPES, ROOM_STATES, TYPE_LABELS, STATE_LABELS, isBookable, groupByFloor } from "./domain/rooms";
export { checkTransition, manualActionsFor } from "./domain/transitions";
export { listRooms, listBookableRooms, assertRoomBookable, createRoom, updateRoom, changeRate, changeRoomState, setRoomStateFromStay, getPlatformCounters } from "./services/rooms.service";

// Contrôleurs : seuls points d'entrée des pages et actions de src/app.
export { roomsPageController, createRoomController, updateRoomController, changeRateController, changeStateController } from "./controllers/rooms.controller";

"use server";
// Actions serveur : fines enveloppes vers les contrôleurs du module auth.
import { revalidatePath } from "next/cache";
import {
  addMemberController,
  changePasswordController,
  changeRoleController,
  loginController,
  logoutController,
  renameOrganizationController,
  revokeMemberController,
  signOutEverywhereController,
  updateNameController,
  type ActionResult,
} from "@/modules/auth";
import { changeRateController, changeStateController, createRoomController, updateRoomController } from "@/modules/rooms";

type State = ActionResult<unknown> | null;

/** Après un changement réussi, toutes les pages sont rechargées : plus besoin d'actualiser à la main. */
async function refreshed<T extends ActionResult<unknown>>(result: T): Promise<T> {
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function loginAction(_s: State, fd: FormData): Promise<State> { return loginController(fd); }
export async function logoutAction(): Promise<void> { return logoutController(); }
export async function signOutEverywhereAction(): Promise<void> { return signOutEverywhereController(); }
export async function changePasswordAction(_s: State, fd: FormData): Promise<State> { return refreshed(await changePasswordController(fd)); }
export async function addMemberAction(_s: State, fd: FormData): Promise<State> { return refreshed(await addMemberController(fd)); }
export async function changeRoleAction(_s: State, fd: FormData): Promise<State> { return refreshed(await changeRoleController(fd)); }
export async function revokeMemberAction(_s: State, fd: FormData): Promise<State> { return refreshed(await revokeMemberController(fd)); }
export async function updateNameAction(_s: State, fd: FormData): Promise<State> { return refreshed(await updateNameController(fd)); }
export async function renameOrganizationAction(_s: State, fd: FormData): Promise<State> { return refreshed(await renameOrganizationController(fd)); }

export async function createRoomAction(_s: State, fd: FormData): Promise<State> { return refreshed(await createRoomController(fd)); }
export async function updateRoomAction(_s: State, fd: FormData): Promise<State> { return refreshed(await updateRoomController(fd)); }
export async function changeRateAction(_s: State, fd: FormData): Promise<State> { return refreshed(await changeRateController(fd)); }
export async function changeStateAction(_s: State, fd: FormData): Promise<State> { return refreshed(await changeStateController(fd)); }

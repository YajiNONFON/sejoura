"use server";
// Actions serveur : fines enveloppes vers les contrôleurs du module auth.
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

type State = ActionResult<unknown> | null;

export async function loginAction(_s: State, fd: FormData): Promise<State> { return loginController(fd); }
export async function logoutAction(): Promise<void> { return logoutController(); }
export async function signOutEverywhereAction(): Promise<void> { return signOutEverywhereController(); }
export async function changePasswordAction(_s: State, fd: FormData): Promise<State> { return changePasswordController(fd); }
export async function addMemberAction(_s: State, fd: FormData): Promise<State> { return addMemberController(fd); }
export async function changeRoleAction(_s: State, fd: FormData): Promise<State> { return changeRoleController(fd); }
export async function revokeMemberAction(_s: State, fd: FormData): Promise<State> { return revokeMemberController(fd); }
export async function updateNameAction(_s: State, fd: FormData): Promise<State> { return updateNameController(fd); }
export async function renameOrganizationAction(_s: State, fd: FormData): Promise<State> { return renameOrganizationController(fd); }

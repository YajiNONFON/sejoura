import { renameOrganization, updateOwnName } from "../services/settings.service";
import { mutationContext, pageGuard, readContext } from "./context";
import { toResult, type ActionResult } from "./result";

export async function settingsPageController() {
  return pageGuard(async () => {
    const { session } = await readContext();
    return { session };
  });
}

export async function updateNameController(fd: FormData): Promise<ActionResult> {
  return toResult(async () => {
    const { session, meta } = await mutationContext();
    await updateOwnName(session, { fullName: fd.get("fullName") ?? "" }, meta);
    return null;
  });
}

export async function renameOrganizationController(fd: FormData): Promise<ActionResult> {
  return toResult(async () => {
    const { session, meta } = await mutationContext();
    await renameOrganization(session, { name: fd.get("name") ?? "" }, meta);
    return null;
  });
}

import { addMember, changeMemberRole, listMembers, revokeMember } from "../services/members.service";
import { listOrganizationAudit } from "../services/audit-query.service";
import { mutationContext, pageGuard, readContext } from "./context";
import { toResult, type ActionResult } from "./result";

export async function teamPageController(searchParams: Record<string, string | string[] | undefined>) {
  return pageGuard(() => loadTeamPage(searchParams));
}

async function loadTeamPage(searchParams: Record<string, string | string[] | undefined>) {
  const { session, meta } = await readContext();
  const flat = Object.fromEntries(
    Object.entries(searchParams).flatMap(([k, v]) => (typeof v === "string" && v !== "" ? [[k, v]] : [])),
  );
  const members = await listMembers(session, meta);
  const audit = await listOrganizationAudit(session, flat, meta);
  return { session, members, audit };
}

export async function addMemberController(fd: FormData): Promise<ActionResult<{ temporaryPassword: string | null }>> {
  return toResult(async () => {
    const { session, meta } = await mutationContext();
    const out = await addMember(session, { email: fd.get("email") ?? "", fullName: fd.get("fullName") ?? "", role: fd.get("role") ?? "" }, meta);
    return { temporaryPassword: out.temporaryPassword };
  });
}

export async function changeRoleController(fd: FormData): Promise<ActionResult> {
  return toResult(async () => {
    const { session, meta } = await mutationContext();
    await changeMemberRole(session, { membershipId: fd.get("membershipId") ?? "", role: fd.get("role") ?? "" }, meta);
    return null;
  });
}

export async function revokeMemberController(fd: FormData): Promise<ActionResult> {
  return toResult(async () => {
    const { session, meta } = await mutationContext();
    await revokeMember(session, { membershipId: fd.get("membershipId") ?? "" }, meta);
    return null;
  });
}

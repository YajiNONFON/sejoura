export type ErrorCode = "BAD_REQUEST" | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "RATE_LIMITED";

const STATUS: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
};

/** Erreur métier typée. Le message est en français et ne contient jamais de détail interne. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fields: Record<string, string> | undefined;

  constructor(code: ErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS[code];
    this.fields = fields;
  }
}

export const badRequest = (message = "Données invalides.", fields?: Record<string, string>) =>
  new AppError("BAD_REQUEST", message, fields);
export const unauthenticated = () => new AppError("UNAUTHENTICATED", "Veuillez vous connecter.");
export const forbidden = (message = "Vous n'avez pas le droit d'effectuer cette action.") =>
  new AppError("FORBIDDEN", message);
export const notFound = () => new AppError("NOT_FOUND", "Élément introuvable.");
export const conflict = (message: string) => new AppError("CONFLICT", message);
export const rateLimited = () =>
  new AppError("RATE_LIMITED", "Trop de tentatives, réessayez dans quelques minutes.");

export const isAppError = (e: unknown): e is AppError => e instanceof AppError;

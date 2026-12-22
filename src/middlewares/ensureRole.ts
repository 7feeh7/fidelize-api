import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "@/entities/User";
import { ForbiddenError } from "@/errors/ForbiddenError";

export const FORBIDDEN_ROLE_MESSAGE =
	"Você não tem permissão para realizar esta ação";

export function ensureRole(...allowedRoles: UserRole[]) {
	return (request: Request, _response: Response, next: NextFunction): void => {
		if (!allowedRoles.includes(request.auth?.role)) {
			next(new ForbiddenError(FORBIDDEN_ROLE_MESSAGE));
			return;
		}

		next();
	};
}

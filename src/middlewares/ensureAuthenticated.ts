import type { NextFunction, Request, Response } from "express";
import type { ITokenProvider } from "@/providers/ITokenProvider";
import { readBearerToken } from "@/utils/readBearerToken";

export function createEnsureAuthenticated(tokenProvider: ITokenProvider) {
	return (request: Request, _response: Response, next: NextFunction): void => {
		try {
			const accessToken = readBearerToken(request.headers.authorization);
			const payload = tokenProvider.verifyAccessToken(accessToken);
			request.auth = {
				userId: payload.sub,
				tenantId: payload.tenantId,
				role: payload.role,
			};
		} catch (error: unknown) {
			next(error);
			return;
		}

		next();
	};
}

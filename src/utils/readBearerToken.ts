import {
	TOKEN_NOT_PROVIDED_MESSAGE,
	UnauthorizedError,
} from "@/errors/UnauthorizedError";

export function readBearerToken(
	authorizationHeader: string | undefined,
): string {
	if (!authorizationHeader?.startsWith("Bearer ")) {
		throw new UnauthorizedError(TOKEN_NOT_PROVIDED_MESSAGE);
	}

	const accessToken = authorizationHeader.slice("Bearer ".length).trim();
	if (!accessToken) {
		throw new UnauthorizedError(TOKEN_NOT_PROVIDED_MESSAGE);
	}

	return accessToken;
}

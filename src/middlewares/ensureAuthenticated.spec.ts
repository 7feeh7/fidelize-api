import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import {
	INVALID_TOKEN_MESSAGE,
	TOKEN_NOT_PROVIDED_MESSAGE,
	UnauthorizedError,
} from "@/errors/UnauthorizedError";
import type { ITokenProvider } from "@/providers/ITokenProvider";
import { createEnsureAuthenticated } from "./ensureAuthenticated";

describe("createEnsureAuthenticated", () => {
	const tokenProvider: ITokenProvider = {
		generateAccessToken: vi.fn(),
		generateRefreshToken: vi.fn(),
		verifyAccessToken: vi.fn(),
	};

	const sut = createEnsureAuthenticated(tokenProvider);

	function createMocks(authorization?: string) {
		const request = {
			headers: { authorization },
		} as Request;
		const response = {} as Response;
		const next = vi.fn() as NextFunction;

		return { request, response, next };
	}

	it("preenche request.auth com os dados do token e chama next", () => {
		const { request, response, next } = createMocks("Bearer access-token");
		vi.mocked(tokenProvider.verifyAccessToken).mockReturnValue({
			sub: "user-id",
			email: "user@example.com",
			tenantId: "tenant-1",
			role: "ATTENDANT",
		});

		sut(request, response, next);

		expect(tokenProvider.verifyAccessToken).toHaveBeenCalledWith(
			"access-token",
		);
		expect(request.auth).toEqual({
			userId: "user-id",
			tenantId: "tenant-1",
			role: "ATTENDANT",
		});
		expect(next).toHaveBeenCalledExactlyOnceWith();
	});

	it("encaminha UnauthorizedError quando o token não é informado", () => {
		const { request, response, next } = createMocks();

		sut(request, response, next);

		expect(next).toHaveBeenCalledExactlyOnceWith(
			new UnauthorizedError(TOKEN_NOT_PROVIDED_MESSAGE),
		);
		expect(request.auth).toBeUndefined();
	});

	it("encaminha UnauthorizedError quando o token é inválido", () => {
		const { request, response, next } = createMocks("Bearer invalid-token");
		vi.mocked(tokenProvider.verifyAccessToken).mockImplementation(() => {
			throw new UnauthorizedError(INVALID_TOKEN_MESSAGE);
		});

		sut(request, response, next);

		expect(next).toHaveBeenCalledExactlyOnceWith(
			new UnauthorizedError(INVALID_TOKEN_MESSAGE),
		);
		expect(request.auth).toBeUndefined();
	});
});

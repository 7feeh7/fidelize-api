import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import type { UserRole } from "@/entities/User";
import { ForbiddenError } from "@/errors/ForbiddenError";
import { ensureRole, FORBIDDEN_ROLE_MESSAGE } from "./ensureRole";

function createMocks(role?: UserRole) {
	const request = (role ? { auth: { role } } : {}) as Request;
	const response = {} as Response;
	const next = vi.fn() as NextFunction;

	return { request, response, next };
}

describe("ensureRole", () => {
	const sut = ensureRole("PLATFORM_ADMIN");

	it("libera PLATFORM_ADMIN", () => {
		const { request, response, next } = createMocks("PLATFORM_ADMIN");

		sut(request, response, next);

		expect(next).toHaveBeenCalledExactlyOnceWith();
	});

	it.each<UserRole>(["TENANT_ADMIN", "ATTENDANT"])(
		"encaminha ForbiddenError para %s",
		(role) => {
			const { request, response, next } = createMocks(role);

			sut(request, response, next);

			expect(next).toHaveBeenCalledExactlyOnceWith(
				new ForbiddenError(FORBIDDEN_ROLE_MESSAGE),
			);
		},
	);

	it("encaminha ForbiddenError quando a requisição não tem autenticação", () => {
		const { request, response, next } = createMocks();

		sut(request, response, next);

		expect(next).toHaveBeenCalledExactlyOnceWith(
			new ForbiddenError(FORBIDDEN_ROLE_MESSAGE),
		);
	});
});

import { describe, expect, it } from "vitest";
import {
	TOKEN_NOT_PROVIDED_MESSAGE,
	UnauthorizedError,
} from "@/errors/UnauthorizedError";
import { readBearerToken } from "./readBearerToken";

describe("readBearerToken", () => {
	it("extrai o token do header", () => {
		expect(readBearerToken("Bearer access-token")).toBe("access-token");
	});

	it.each([undefined, "", "Basic abc", "Bearer ", "Bearer    "])(
		"rejeita header sem token: %j",
		(header) => {
			expect(() => readBearerToken(header)).toThrow(
				new UnauthorizedError(TOKEN_NOT_PROVIDED_MESSAGE),
			);
		},
	);
});

import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

describe("app", () => {
	let server: Server;
	let baseUrl: string;

	beforeAll(async () => {
		vi.stubEnv("DB_HOST", "127.0.0.1");
		vi.stubEnv("DB_PORT", "1");
		vi.stubEnv("DB_USER", "user");
		vi.stubEnv("DB_PASSWORD", "password");
		vi.stubEnv("DB_NAME", "database");
		vi.stubEnv("JWT_SECRET", "secret");

		// O ambiente é validado na importação, por isso o import vem depois dos stubs.
		const { app } = await import("./app.js");

		await new Promise<void>((resolve) => {
			server = app.listen(0, "127.0.0.1", () => resolve());
		});
		baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	});

	afterAll(async () => {
		vi.unstubAllEnvs();
		await new Promise((resolve) => server.close(resolve));
	});

	it("responde 401 em JSON quando a rota protegida é chamada sem token", async () => {
		const response = await fetch(`${baseUrl}/me`);

		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({ message: "Token não informado" });
	});

	it("responde 400 de validação quando o login vem sem corpo", async () => {
		const response = await fetch(`${baseUrl}/login`, { method: "POST" });

		expect(response.status).toBe(400);
		expect(await response.json()).toEqual({
			message: "E-mail e senha são obrigatórios",
		});
	});
});

import { describe, expect, it } from "vitest";
import { loadEnv } from "./loadEnv";

const requiredVariables = {
	DB_HOST: "localhost",
	DB_PORT: "5432",
	DB_USER: "user",
	DB_PASSWORD: "password",
	DB_NAME: "fidelizei",
	JWT_SECRET: "secret",
};

const defaultValues = {
	NODE_ENV: "production",
	PORT: "3333",
	CORS_ORIGIN: "http://localhost:5173",
	LOG_LEVEL: "info",
	DB_SSL: false,
	JWT_EXPIRES_IN: "1d",
	JWT_REFRESH_EXPIRES_IN: "7d",
};

describe("loadEnv", () => {
	it.each(Object.keys(requiredVariables))(
		"rejeita o ambiente quando %s está ausente",
		(name) => {
			const source = { ...requiredVariables, [name]: undefined };

			expect(() => loadEnv(source)).toThrow(
				new Error(`Variáveis de ambiente obrigatórias ausentes: ${name}`),
			);
		},
	);

	it("lista todas as variáveis ausentes em um único erro", () => {
		expect(() => loadEnv({})).toThrow(
			new Error(
				"Variáveis de ambiente obrigatórias ausentes: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET",
			),
		);
	});

	it.each(["", "   "])("rejeita JWT_SECRET vazio (%j)", (secret) => {
		const source = { ...requiredVariables, JWT_SECRET: secret };

		expect(() => loadEnv(source)).toThrow(
			new Error("Variáveis de ambiente obrigatórias ausentes: JWT_SECRET"),
		);
	});

	it("aplica os padrões quando as opcionais estão ausentes", () => {
		expect(loadEnv(requiredVariables)).toEqual({
			...requiredVariables,
			...defaultValues,
		});
	});

	it("aplica os padrões quando as opcionais estão vazias", () => {
		const source = {
			...requiredVariables,
			NODE_ENV: "",
			PORT: "",
			CORS_ORIGIN: "",
			LOG_LEVEL: "",
			DB_SSL: "",
			JWT_EXPIRES_IN: "",
			JWT_REFRESH_EXPIRES_IN: "",
		};

		expect(loadEnv(source)).toEqual({ ...requiredVariables, ...defaultValues });
	});

	it("usa os valores informados nas opcionais", () => {
		const informedValues = {
			NODE_ENV: "development",
			PORT: "3000",
			CORS_ORIGIN: "https://app.exemplo.com",
			LOG_LEVEL: "debug",
			JWT_EXPIRES_IN: "15m",
			JWT_REFRESH_EXPIRES_IN: "30d",
		};

		expect(loadEnv({ ...requiredVariables, ...informedValues })).toMatchObject(
			informedValues,
		);
	});

	it.each([
		["true", true],
		[" TRUE ", true],
		["1", true],
		["false", false],
		["0", false],
	])("interpreta DB_SSL %j como %s", (value, expected) => {
		expect(loadEnv({ ...requiredVariables, DB_SSL: value }).DB_SSL).toBe(
			expected,
		);
	});

	it("preserva espaços em segredos", () => {
		const secrets = { DB_PASSWORD: " senha ", JWT_SECRET: " segredo " };

		expect(loadEnv({ ...requiredVariables, ...secrets })).toMatchObject(
			secrets,
		);
	});
});

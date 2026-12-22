import type { SignOptions } from "jsonwebtoken";

type EnvSource = Record<string, string | undefined>;

export interface Env {
	NODE_ENV: string;
	PORT: string;
	CORS_ORIGIN: string;
	LOG_LEVEL: string;
	DB_HOST: string;
	DB_PORT: string;
	DB_USER: string;
	DB_PASSWORD: string;
	DB_NAME: string;
	DB_SSL: boolean;
	JWT_SECRET: string;
	JWT_EXPIRES_IN: SignOptions["expiresIn"];
	JWT_REFRESH_EXPIRES_IN: SignOptions["expiresIn"];
}

const REQUIRED_VARIABLES = [
	"DB_HOST",
	"DB_PORT",
	"DB_USER",
	"DB_PASSWORD",
	"DB_NAME",
	"JWT_SECRET",
] as const;

type RequiredVariables = Record<(typeof REQUIRED_VARIABLES)[number], string>;

function isBlank(value: string | undefined): boolean {
	return !value?.trim();
}

function assertRequiredVariables(
	source: EnvSource,
): asserts source is EnvSource & RequiredVariables {
	const missing = REQUIRED_VARIABLES.filter((name) => isBlank(source[name]));

	if (missing.length > 0) {
		throw new Error(
			`Variáveis de ambiente obrigatórias ausentes: ${missing.join(", ")}`,
		);
	}
}

function withDefault(value: string | undefined, defaultValue: string): string {
	return value?.trim() || defaultValue;
}

function isEnabled(value: string | undefined): boolean {
	return ["true", "1"].includes(withDefault(value, "false").toLowerCase());
}

export function loadEnv(source: EnvSource): Env {
	assertRequiredVariables(source);

	return {
		NODE_ENV: withDefault(source.NODE_ENV, "production"),
		PORT: withDefault(source.PORT, "3333"),
		CORS_ORIGIN: withDefault(source.CORS_ORIGIN, "http://localhost:5173"),
		LOG_LEVEL: withDefault(source.LOG_LEVEL, "info"),
		DB_HOST: source.DB_HOST,
		DB_PORT: source.DB_PORT,
		DB_USER: source.DB_USER,
		DB_PASSWORD: source.DB_PASSWORD,
		DB_NAME: source.DB_NAME,
		DB_SSL: isEnabled(source.DB_SSL),
		JWT_SECRET: source.JWT_SECRET,
		JWT_EXPIRES_IN: withDefault(
			source.JWT_EXPIRES_IN,
			"1d",
		) as SignOptions["expiresIn"],
		JWT_REFRESH_EXPIRES_IN: withDefault(
			source.JWT_REFRESH_EXPIRES_IN,
			"7d",
		) as SignOptions["expiresIn"],
	};
}

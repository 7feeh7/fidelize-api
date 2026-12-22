import { Writable } from "node:stream";
import type { LoggerOptions } from "pino";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PinoLoggerProvider, resolveLoggerOptions } from "./PinoLoggerProvider";

const output = vi.hoisted(() => ({ lines: [] as string[] }));

// Mantém o Pino real e só troca o destino, para verificar a linha gravada.
vi.mock("pino", async (importOriginal) => {
	const { default: pino } = await importOriginal<typeof import("pino")>();
	const destination = new Writable({
		write(chunk, _encoding, callback) {
			output.lines.push(String(chunk));
			callback();
		},
	});

	return { default: (options: LoggerOptions) => pino(options, destination) };
});

describe("resolveLoggerOptions", () => {
	it("usa o nível configurado e saída JSON fora de development", () => {
		const options = resolveLoggerOptions({
			LOG_LEVEL: "debug",
			NODE_ENV: "production",
		});

		expect(options.level).toBe("debug");
		expect(options.transport).toBeUndefined();
	});

	it("configura pino-pretty em development", () => {
		const options = resolveLoggerOptions({
			LOG_LEVEL: "info",
			NODE_ENV: "development",
		});

		expect(options.transport).toEqual({
			target: "pino-pretty",
			options: {
				colorize: true,
				translateTime: "yyyy-mm-dd HH:MM:ss",
				ignore: "pid,hostname",
				sync: true,
			},
		});
	});
});

describe("PinoLoggerProvider", () => {
	const createSut = (LOG_LEVEL = "info") =>
		new PinoLoggerProvider({ LOG_LEVEL, NODE_ENV: "production" });

	beforeEach(() => {
		output.lines.length = 0;
	});

	it.each([
		["info", 30],
		["warn", 40],
		["error", 50],
	] as const)("grava mensagem e contexto em %s", (method, level) => {
		createSut()[method]("mensagem", { tenantId: "tenant-1" });

		expect(output.lines).toHaveLength(1);
		expect(JSON.parse(output.lines[0])).toMatchObject({
			level,
			msg: "mensagem",
			tenantId: "tenant-1",
		});
	});

	it("grava a mensagem sem contexto", () => {
		createSut().info("mensagem");

		expect(JSON.parse(output.lines[0])).toMatchObject({ msg: "mensagem" });
	});

	it("não grava abaixo do nível configurado", () => {
		createSut("error").info("mensagem");

		expect(output.lines).toEqual([]);
	});

	it("serializa o erro e oculta o detail do Postgres", () => {
		const error = Object.assign(new Error("falha"), {
			detail: "Key (phone)=(11999999999) already exists.",
		});

		createSut().error("mensagem", { err: error });

		expect(JSON.parse(output.lines[0]).err).toMatchObject({
			message: "falha",
			stack: expect.any(String),
			detail: "[Redacted]",
		});
	});
});

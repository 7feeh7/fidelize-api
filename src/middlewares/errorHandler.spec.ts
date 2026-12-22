import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express, {
	type NextFunction,
	type Request,
	type Response,
} from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/errors/AppError";
import { ForbiddenError } from "@/errors/ForbiddenError";
import { NotFoundError } from "@/errors/NotFoundError";
import { UnauthorizedError } from "@/errors/UnauthorizedError";
import { ValidationError } from "@/errors/ValidationError";
import { logger } from "@/providers/implementations/PinoLogger";
import {
	errorHandler,
	INTERNAL_ERROR_MESSAGE,
	INVALID_REQUEST_MESSAGE,
} from "./errorHandler";

class UnmappedError extends AppError {}

describe("errorHandler", () => {
	const handler = vi.fn<(request: Request) => Promise<void>>();
	let server: Server;
	let baseUrl: string;

	beforeEach(async () => {
		vi.spyOn(logger, "error").mockImplementation(() => undefined);
		handler.mockReset();

		const app = express();
		app.use(express.json({ limit: "1kb" }));
		app.post("/", (request) => handler(request));
		app.use(errorHandler);

		await new Promise<void>((resolve) => {
			server = app.listen(0, "127.0.0.1", () => resolve());
		});
		baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	});

	afterEach(async () => {
		vi.restoreAllMocks();
		await new Promise((resolve) => server.close(resolve));
	});

	async function post(body = "{}") {
		const response = await fetch(baseUrl, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body,
		});

		return { status: response.status, body: await response.json() };
	}

	it.each([
		[400, new ValidationError("Informe o cliente")],
		[401, new UnauthorizedError("Token inválido")],
		[403, new ForbiddenError("Sem permissão")],
		[404, new NotFoundError("Usuário não encontrado")],
	])("responde %i com a mensagem de %s", async (status, error) => {
		handler.mockRejectedValue(error);

		const response = await post();

		expect(response).toEqual({ status, body: { message: error.message } });
		expect(logger.error).not.toHaveBeenCalled();
	});

	it.each([
		["erro de banco", new Error('insert into "users" - duplicate key')],
		["classe de erro sem status mapeado", new UnmappedError("detalhe interno")],
		["valor lançado que não é Error", "detalhe interno"],
		[
			"erro com status 5xx",
			Object.assign(new Error("detalhe interno"), { status: 503 }),
		],
	])("responde 500 genérico e registra no log: %s", async (_case, error) => {
		handler.mockRejectedValue(error);

		const response = await post();

		expect(response).toEqual({
			status: 500,
			body: { message: INTERNAL_ERROR_MESSAGE },
		});
		expect(logger.error).toHaveBeenCalledExactlyOnceWith(
			{ err: error, method: "POST", path: "/" },
			expect.any(String),
		);
	});

	it("responde 400 em JSON quando o corpo é malformado", async () => {
		const response = await post('{"email":');

		expect(response).toEqual({
			status: 400,
			body: { message: INVALID_REQUEST_MESSAGE },
		});
		expect(handler).not.toHaveBeenCalled();
		expect(logger.error).not.toHaveBeenCalled();
	});

	it("preserva o status 413 quando o corpo excede o limite", async () => {
		const response = await post(JSON.stringify({ notes: "a".repeat(2000) }));

		expect(response).toEqual({
			status: 413,
			body: { message: INVALID_REQUEST_MESSAGE },
		});
	});

	it("delega ao Express quando a resposta já começou a ser enviada", () => {
		const error = new Error("falha no envio");
		const status = vi.fn();
		const next = vi.fn() as NextFunction;

		errorHandler(
			error,
			{ method: "GET", path: "/" } as Request,
			{ headersSent: true, status } as unknown as Response,
			next,
		);

		expect(next).toHaveBeenCalledExactlyOnceWith(error);
		expect(status).not.toHaveBeenCalled();
	});
});

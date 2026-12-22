import { EventEmitter } from "node:events";
import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { createHttpLogger } from "./httpLogger";

describe("createHttpLogger", () => {
	it("registra a requisição somente quando a resposta termina", () => {
		const loggerProvider = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
		const next = vi.fn();
		const response = Object.assign(new EventEmitter(), { statusCode: 201 });
		const sut = createHttpLogger(loggerProvider);

		sut(
			{ method: "POST", path: "/customers" } as Request,
			response as unknown as Response,
			next,
		);

		expect(next).toHaveBeenCalledExactlyOnceWith();
		expect(loggerProvider.info).not.toHaveBeenCalled();

		response.emit("finish");

		expect(loggerProvider.info).toHaveBeenCalledExactlyOnceWith(
			"Requisicao HTTP concluida",
			{
				method: "POST",
				path: "/customers",
				statusCode: 201,
				durationMs: expect.any(Number),
			},
		);
	});
});

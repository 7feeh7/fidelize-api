import type { Context } from "aws-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loggerProvider } from "@/providers/loggerProvider";
import { runDailyRoutineUseCase } from "@/useCases/RunDailyRoutine";
import { handler } from "./lambda";

const serverlessHandler = vi.hoisted(() => vi.fn());

vi.mock("serverless-http", () => ({ default: () => serverlessHandler }));
vi.mock("./app", () => ({ app: {} }));
vi.mock("@/providers/loggerProvider", () => ({
	loggerProvider: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock("@/useCases/RunDailyRoutine", () => ({
	runDailyRoutineUseCase: { execute: vi.fn() },
}));

describe("handler", () => {
	const event = { action: "daily-routine" };

	beforeEach(() => {
		vi.resetAllMocks();
	});

	it("executa a rotina diária e responde 200", async () => {
		const response = await handler(event, {} as Context);

		expect(runDailyRoutineUseCase.execute).toHaveBeenCalledExactlyOnceWith();
		expect(response).toMatchObject({ statusCode: 200 });
		expect(loggerProvider.info).toHaveBeenCalledExactlyOnceWith(
			"Rotina diaria executada com sucesso",
			{ event: "daily-routine" },
		);
		expect(serverlessHandler).not.toHaveBeenCalled();
	});

	it("registra a falha da rotina e mantém a invocação em erro", async () => {
		const error = new Error("falha na rotina");
		vi.mocked(runDailyRoutineUseCase.execute).mockRejectedValue(error);

		await expect(handler(event, {} as Context)).rejects.toBe(error);

		expect(loggerProvider.error).toHaveBeenCalledExactlyOnceWith(
			"Falha na rotina diaria",
			{ err: error, event: "daily-routine" },
		);
	});

	it("encaminha os demais eventos ao Express", async () => {
		const httpEvent = { rawPath: "/me" };
		const context = {} as Context;
		serverlessHandler.mockResolvedValue({ statusCode: 401 });

		const response = await handler(httpEvent, context);

		expect(response).toEqual({ statusCode: 401 });
		expect(serverlessHandler).toHaveBeenCalledExactlyOnceWith(
			httpEvent,
			context,
		);
		expect(context.callbackWaitsForEmptyEventLoop).toBe(false);
		expect(runDailyRoutineUseCase.execute).not.toHaveBeenCalled();
	});
});

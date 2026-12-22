import type { Context } from "aws-lambda";
import serverless from "serverless-http";
import { loggerProvider } from "@/providers/loggerProvider";
import { runDailyRoutineUseCase } from "@/useCases/RunDailyRoutine";
import { app } from "./app";
import { isDailyRoutineEvent } from "./lambda/isDailyRoutineEvent";

const serverlessHandler = serverless(app);

export async function handler(
	event: unknown,
	context: Context,
): Promise<unknown> {
	// Knex keeps the pool open; without this the invocation waits until Lambda times out.
	context.callbackWaitsForEmptyEventLoop = false;

	if (isDailyRoutineEvent(event)) {
		try {
			await runDailyRoutineUseCase.execute();

			loggerProvider.info("Rotina diaria executada com sucesso", {
				event: "daily-routine",
			});

			return {
				statusCode: 200,
				body: JSON.stringify({
					message: "Rotina diária executada com sucesso",
				}),
			};
		} catch (error) {
			loggerProvider.error("Falha na rotina diaria", {
				err: error,
				event: "daily-routine",
			});

			throw error;
		}
	}

	return serverlessHandler(event as Record<string, unknown>, context);
}

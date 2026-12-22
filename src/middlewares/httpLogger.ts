import type { NextFunction, Request, Response } from "express";
import type { ILoggerProvider } from "@/providers/ILoggerProvider";

export function createHttpLogger(loggerProvider: ILoggerProvider) {
	return (request: Request, response: Response, next: NextFunction): void => {
		const start = Date.now();

		response.on("finish", () => {
			loggerProvider.info("Requisicao HTTP concluida", {
				method: request.method,
				path: request.path,
				statusCode: response.statusCode,
				durationMs: Date.now() - start,
			});
		});

		next();
	};
}

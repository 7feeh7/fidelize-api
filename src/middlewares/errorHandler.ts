import type { NextFunction, Request, Response } from "express";
import { AppError } from "@/errors/AppError";
import { ForbiddenError } from "@/errors/ForbiddenError";
import { NotFoundError } from "@/errors/NotFoundError";
import { UnauthorizedError } from "@/errors/UnauthorizedError";
import { ValidationError } from "@/errors/ValidationError";
import type { ILoggerProvider } from "@/providers/ILoggerProvider";

export const INTERNAL_ERROR_MESSAGE = "Erro interno do servidor";
export const INVALID_REQUEST_MESSAGE = "Requisição inválida";

const STATUS_BY_ERROR_CLASS = [
	[ValidationError, 400],
	[UnauthorizedError, 401],
	[ForbiddenError, 403],
	[NotFoundError, 404],
] as const;

interface HttpErrorBody {
	status: number;
	message: string;
}

function resolveAppErrorStatus(error: AppError): number | undefined {
	return STATUS_BY_ERROR_CLASS.find(
		([errorClass]) => error instanceof errorClass,
	)?.[1];
}

// Express e body-parser marcam com `status` 4xx os erros causados pela requisição
// (JSON malformado, corpo grande demais, URL mal codificada).
function resolveFrameworkClientStatus(error: unknown): number | undefined {
	if (!(error instanceof Error) || !("status" in error)) {
		return undefined;
	}

	const { status } = error;
	const isClientError =
		typeof status === "number" && status >= 400 && status < 500;

	return isClientError ? status : undefined;
}

function resolveHttpError(error: unknown): HttpErrorBody | undefined {
	if (error instanceof AppError) {
		const status = resolveAppErrorStatus(error);
		return status ? { status, message: error.message } : undefined;
	}

	const status = resolveFrameworkClientStatus(error);
	return status ? { status, message: INVALID_REQUEST_MESSAGE } : undefined;
}

export function createErrorHandler(loggerProvider: ILoggerProvider) {
	return (
		error: unknown,
		request: Request,
		response: Response,
		next: NextFunction,
	): void => {
		const httpError = resolveHttpError(error);

		if (!httpError) {
			loggerProvider.error("Erro nao tratado na requisicao", {
				err: error,
				method: request.method,
				path: request.path,
			});
		}

		if (response.headersSent) {
			next(error);
			return;
		}

		const { status, message } = httpError ?? {
			status: 500,
			message: INTERNAL_ERROR_MESSAGE,
		};

		response.status(status).json({ message });
	};
}

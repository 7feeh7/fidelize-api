import type { NextFunction, Request, Response } from "express";

// No Express 5, `request.body` fica undefined quando a requisição não traz corpo JSON;
// sem isso, a leitura dos campos falha antes da validação e vira 500.
export function ensureRequestBody(
	request: Request,
	_response: Response,
	next: NextFunction,
): void {
	request.body ??= {};
	next();
}

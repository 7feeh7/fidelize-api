import type { Request, Response } from "express";
import { ValidationError } from "@/errors/ValidationError";
import type { DeactivateServiceUseCase } from "./DeactivateServiceUseCase";

export class DeactivateServiceController {
	constructor(private deactivateServiceUseCase: DeactivateServiceUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { id } = request.params;

		if (typeof id !== "string" || !id.trim()) {
			throw new ValidationError("Serviço inválido");
		}

		await this.deactivateServiceUseCase.execute(request.auth.tenantId, {
			id,
		});

		return response.status(204).send();
	}
}

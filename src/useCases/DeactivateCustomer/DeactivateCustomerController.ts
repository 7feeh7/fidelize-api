import type { Request, Response } from "express";
import { ValidationError } from "@/errors/ValidationError";
import type { DeactivateCustomerUseCase } from "./DeactivateCustomerUseCase";

export class DeactivateCustomerController {
	constructor(private deactivateCustomerUseCase: DeactivateCustomerUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { id } = request.params;

		if (typeof id !== "string" || !id.trim()) {
			throw new ValidationError("Cliente inválido");
		}

		await this.deactivateCustomerUseCase.execute(request.auth.tenantId, {
			id,
		});

		return response.status(204).send();
	}
}

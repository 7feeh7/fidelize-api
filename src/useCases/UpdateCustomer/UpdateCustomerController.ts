import type { Request, Response } from "express";
import { ValidationError } from "@/errors/ValidationError";
import type { UpdateCustomerUseCase } from "./UpdateCustomerUseCase";

export class UpdateCustomerController {
	constructor(private updateCustomerUseCase: UpdateCustomerUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { id } = request.params;
		const { name, phone, dateOfBirth, leadSource, referrerId } = request.body;

		if (typeof id !== "string" || !id.trim()) {
			throw new ValidationError("Cliente inválido");
		}

		await this.updateCustomerUseCase.execute(request.auth.tenantId, {
			id,
			name,
			phone,
			dateOfBirth,
			leadSource,
			referrerId,
		});

		return response.status(204).send();
	}
}

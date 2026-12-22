import type { Request, Response } from "express";
import { ValidationError } from "@/errors/ValidationError";
import type { SetLoyaltyRuleActiveUseCase } from "./SetLoyaltyRuleActiveUseCase";

export class SetLoyaltyRuleActiveController {
	constructor(
		private setLoyaltyRuleActiveUseCase: SetLoyaltyRuleActiveUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { id } = request.params;
		const { active } = request.body;

		if (typeof id !== "string" || !id.trim()) {
			throw new ValidationError("Regra de fidelidade inválida");
		}

		await this.setLoyaltyRuleActiveUseCase.execute(request.auth.tenantId, {
			id,
			active,
		});

		return response.status(204).send();
	}
}

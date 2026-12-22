import type { Request, Response } from "express";
import { ValidationError } from "@/errors/ValidationError";
import type { UpdateLoyaltyRuleUseCase } from "./UpdateLoyaltyRuleUseCase";

export class UpdateLoyaltyRuleController {
	constructor(private updateLoyaltyRuleUseCase: UpdateLoyaltyRuleUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { id } = request.params;
		const {
			name,
			description,
			triggerType,
			visitCount,
			rewardType,
			rewardValue,
			freeServiceId,
			validDays,
		} = request.body;

		if (typeof id !== "string" || !id.trim()) {
			throw new ValidationError("Regra de fidelidade inválida");
		}

		await this.updateLoyaltyRuleUseCase.execute(request.auth.tenantId, {
			id,
			name,
			description,
			triggerType,
			visitCount,
			rewardType,
			rewardValue,
			freeServiceId,
			validDays,
		});

		return response.status(204).send();
	}
}

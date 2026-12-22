import type { Request, Response } from "express";
import type { CreateLoyaltyRuleUseCase } from "./CreateLoyaltyRuleUseCase";

export class CreateLoyaltyRuleController {
	constructor(private createLoyaltyRuleUseCase: CreateLoyaltyRuleUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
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

		await this.createLoyaltyRuleUseCase.execute(request.auth.tenantId, {
			name,
			description,
			triggerType,
			visitCount,
			rewardType,
			rewardValue,
			freeServiceId,
			validDays,
		});

		return response.status(201).json();
	}
}

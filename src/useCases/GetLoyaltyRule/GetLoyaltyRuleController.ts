import type { Request, Response } from "express";
import { ValidationError } from "@/errors/ValidationError";
import type { GetLoyaltyRuleUseCase } from "./GetLoyaltyRuleUseCase";

export class GetLoyaltyRuleController {
	constructor(private getLoyaltyRuleUseCase: GetLoyaltyRuleUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { id } = request.params;

		if (typeof id !== "string" || !id.trim()) {
			throw new ValidationError("Regra de fidelidade inválida");
		}

		const data = await this.getLoyaltyRuleUseCase.execute(
			request.auth.tenantId,
			{ id },
		);

		return response.status(200).json(data);
	}
}

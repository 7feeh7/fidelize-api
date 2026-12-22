import type { Request, Response } from "express";
import type { CreateReferralUseCase } from "./CreateReferralUseCase";

export class CreateReferralController {
	constructor(private createReferralUseCase: CreateReferralUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { referrerId, referredId } = request.body;

		await this.createReferralUseCase.execute(request.auth.tenantId, {
			referrerId,
			referredId,
		});

		return response.status(201).json();
	}
}

import type { Request, Response } from "express";
import type { CancelReferralUseCase } from "./CancelReferralUseCase";

export class CancelReferralController {
	constructor(private cancelReferralUseCase: CancelReferralUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { id } = request.params;

		await this.cancelReferralUseCase.execute(request.auth.tenantId, {
			id: String(id),
		});

		return response.status(204).send();
	}
}

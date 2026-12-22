import type { Request, Response } from "express";
import { readRouteParam } from "@/utils/readRouteParam";
import type { CancelCustomerRewardUseCase } from "./CancelCustomerRewardUseCase";

export class CancelCustomerRewardController {
	constructor(
		private cancelCustomerRewardUseCase: CancelCustomerRewardUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		await this.cancelCustomerRewardUseCase.execute(request.auth.tenantId, {
			customerId: readRouteParam(request.params.customerId, "customerId"),
			rewardId: readRouteParam(request.params.rewardId, "rewardId"),
		});

		return response.status(204).send();
	}
}

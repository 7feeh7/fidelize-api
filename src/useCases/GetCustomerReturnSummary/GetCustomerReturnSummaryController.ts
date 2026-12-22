import type { Request, Response } from "express";
import { readRouteParam } from "@/utils/readRouteParam";
import type { GetCustomerReturnSummaryUseCase } from "./GetCustomerReturnSummaryUseCase";

export class GetCustomerReturnSummaryController {
	constructor(
		private getCustomerReturnSummaryUseCase: GetCustomerReturnSummaryUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const result = await this.getCustomerReturnSummaryUseCase.execute(
			request.auth.tenantId,
			readRouteParam(request.params.customerId, "customerId"),
		);
		return response.status(200).json(result);
	}
}

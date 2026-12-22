import type { Request, Response } from "express";
import { readRouteParam } from "@/utils/readRouteParam";
import type { GetCustomerSummaryUseCase } from "./GetCustomerSummaryUseCase";

export class GetCustomerSummaryController {
	constructor(private getCustomerSummaryUseCase: GetCustomerSummaryUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const result = await this.getCustomerSummaryUseCase.execute(
			request.auth.tenantId,
			readRouteParam(request.params.customerId, "customerId"),
		);
		return response.status(200).json(result);
	}
}

import type { Request, Response } from "express";
import { readRouteParam } from "@/utils/readRouteParam";
import type { CreateCustomerMessageUseCase } from "./CreateCustomerMessageUseCase";

export class CreateCustomerMessageController {
	constructor(
		private createCustomerMessageUseCase: CreateCustomerMessageUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { templateId, content, scheduledFor } = request.body;

		const result = await this.createCustomerMessageUseCase.execute(
			request.auth.tenantId,
			{
				customerId: readRouteParam(request.params.customerId, "customerId"),
				templateId,
				content,
				scheduledFor,
			},
		);

		return response.status(201).json(result);
	}
}

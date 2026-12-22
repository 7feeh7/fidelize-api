import type { Request, Response } from "express";
import type { ListServicesUseCase } from "./ListServicesUseCase";

export class ListServicesController {
	constructor(private listServicesUseCase: ListServicesUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const result = await this.listServicesUseCase.execute(
			request.auth.tenantId,
		);

		return response.status(200).json(result);
	}
}

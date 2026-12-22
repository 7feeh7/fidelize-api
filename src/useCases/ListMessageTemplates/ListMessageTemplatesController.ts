import type { Request, Response } from "express";
import type { ListMessageTemplatesUseCase } from "./ListMessageTemplatesUseCase";

export class ListMessageTemplatesController {
	constructor(
		private listMessageTemplatesUseCase: ListMessageTemplatesUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const result = await this.listMessageTemplatesUseCase.execute(
			request.auth.tenantId,
		);
		return response.status(200).json(result);
	}
}

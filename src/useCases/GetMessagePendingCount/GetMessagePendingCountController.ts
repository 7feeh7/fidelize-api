import type { Request, Response } from "express";
import type { GetMessagePendingCountUseCase } from "./GetMessagePendingCountUseCase";

export class GetMessagePendingCountController {
	constructor(
		private getMessagePendingCountUseCase: GetMessagePendingCountUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const result = await this.getMessagePendingCountUseCase.execute(
			request.auth.tenantId,
		);
		return response.status(200).json(result);
	}
}

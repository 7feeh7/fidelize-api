import type { Request, Response } from "express";
import type { GetMessageTemplateUseCase } from "./GetMessageTemplateUseCase";

export class GetMessageTemplateController {
	constructor(private getMessageTemplateUseCase: GetMessageTemplateUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const result = await this.getMessageTemplateUseCase.execute(
			request.auth.tenantId,
			{
				id: request.params.id as string,
			},
		);

		return response.status(200).json(result);
	}
}

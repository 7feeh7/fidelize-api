import type { Request, Response } from "express";
import type { PreviewMessageTemplateUseCase } from "./PreviewMessageTemplateUseCase";

export class PreviewMessageTemplateController {
	constructor(
		private previewMessageTemplateUseCase: PreviewMessageTemplateUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { content, templateId, customerId } = request.body;

		const result = await this.previewMessageTemplateUseCase.execute(
			request.auth.tenantId,
			{
				content,
				templateId,
				customerId,
			},
		);

		return response.status(200).json(result);
	}
}

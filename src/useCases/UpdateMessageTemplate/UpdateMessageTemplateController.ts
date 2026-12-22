import type { Request, Response } from "express";
import type { UpdateMessageTemplateUseCase } from "./UpdateMessageTemplateUseCase";

export class UpdateMessageTemplateController {
	constructor(
		private updateMessageTemplateUseCase: UpdateMessageTemplateUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { name, content } = request.body;

		await this.updateMessageTemplateUseCase.execute(request.auth.tenantId, {
			id: request.params.id as string,
			name,
			content,
		});

		return response.status(200).json();
	}
}

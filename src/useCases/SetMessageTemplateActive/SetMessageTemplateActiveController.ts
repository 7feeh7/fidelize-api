import type { Request, Response } from "express";
import type { SetMessageTemplateActiveUseCase } from "./SetMessageTemplateActiveUseCase";

export class SetMessageTemplateActiveController {
	constructor(
		private setMessageTemplateActiveUseCase: SetMessageTemplateActiveUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { active } = request.body;

		await this.setMessageTemplateActiveUseCase.execute(request.auth.tenantId, {
			id: request.params.id as string,
			active,
		});

		return response.status(200).json();
	}
}

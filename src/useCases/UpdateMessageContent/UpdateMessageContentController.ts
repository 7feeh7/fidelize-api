import type { Request, Response } from "express";
import { readRouteParam } from "@/utils/readRouteParam";
import type { UpdateMessageContentUseCase } from "./UpdateMessageContentUseCase";

export class UpdateMessageContentController {
	constructor(
		private updateMessageContentUseCase: UpdateMessageContentUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { content } = request.body;

		const result = await this.updateMessageContentUseCase.execute(
			request.auth.tenantId,
			{
				id: readRouteParam(request.params.id, "id"),
				content,
			},
		);

		return response.status(200).json(result);
	}
}

import type { Request, Response } from "express";
import { readRouteParam } from "@/utils/readRouteParam";
import type { GetMessageWhatsAppLinkUseCase } from "./GetMessageWhatsAppLinkUseCase";

export class GetMessageWhatsAppLinkController {
	constructor(
		private getMessageWhatsAppLinkUseCase: GetMessageWhatsAppLinkUseCase,
	) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const result = await this.getMessageWhatsAppLinkUseCase.execute(
			request.auth.tenantId,
			readRouteParam(request.params.id, "id"),
		);

		return response.status(200).json(result);
	}
}

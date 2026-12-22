import type { Request, Response } from "express";
import { readRouteParam } from "@/utils/readRouteParam";
import type { CancelMessageUseCase } from "./CancelMessageUseCase";

export class CancelMessageController {
	constructor(private cancelMessageUseCase: CancelMessageUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		await this.cancelMessageUseCase.execute(
			request.auth.tenantId,
			readRouteParam(request.params.id, "id"),
		);

		return response.status(204).send();
	}
}

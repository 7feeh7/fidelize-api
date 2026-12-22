import type { Request, Response } from "express";
import { readRouteParam } from "@/utils/readRouteParam";
import type { GetAppointmentUseCase } from "./GetAppointmentUseCase";

export class GetAppointmentController {
	constructor(private getAppointmentUseCase: GetAppointmentUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const result = await this.getAppointmentUseCase.execute(
			request.auth.tenantId,
			{
				id: readRouteParam(request.params.id, "id"),
			},
		);

		return response.status(200).json(result);
	}
}

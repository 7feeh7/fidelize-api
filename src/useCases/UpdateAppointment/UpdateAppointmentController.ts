import type { Request, Response } from "express";
import { readRouteParam } from "@/utils/readRouteParam";
import type { UpdateAppointmentUseCase } from "./UpdateAppointmentUseCase";

export class UpdateAppointmentController {
	constructor(private updateAppointmentUseCase: UpdateAppointmentUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const {
			customerId,
			appointmentDate,
			userId,
			discountAmount,
			customerRewardId,
			notes,
			items,
		} = request.body;

		await this.updateAppointmentUseCase.execute(request.auth.tenantId, {
			id: readRouteParam(request.params.id, "id"),
			customerId,
			appointmentDate,
			loggedUserId: request.auth.userId,
			userId,
			discountAmount,
			customerRewardId,
			notes,
			items,
		});

		return response.status(200).json();
	}
}

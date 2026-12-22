import type { Request, Response } from "express";
import type { CreateAppointmentUseCase } from "./CreateAppointmentUseCase";

export class CreateAppointmentController {
	constructor(private createAppointmentUseCase: CreateAppointmentUseCase) {}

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

		const { grantedRewards } = await this.createAppointmentUseCase.execute(
			request.auth.tenantId,
			{
				customerId,
				appointmentDate,
				loggedUserId: request.auth.userId,
				userId,
				discountAmount,
				customerRewardId,
				notes,
				items,
			},
		);

		return response.status(201).json({ grantedRewards });
	}
}

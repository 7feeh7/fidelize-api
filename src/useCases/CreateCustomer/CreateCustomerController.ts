import type { Request, Response } from "express";
import type { CreateCustomerUseCase } from "./CreateCustomerUseCase";

export class CreateCustomerController {
	constructor(private createCustomerUseCase: CreateCustomerUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { name, phone, dateOfBirth, leadSource, referrerId } = request.body;

		const { grantedRewards } = await this.createCustomerUseCase.execute(
			request.auth.tenantId,
			{
				name,
				phone,
				dateOfBirth,
				leadSource,
				referrerId,
				isExistingCustomer: Boolean(request.body.isExistingCustomer),
			},
		);

		return response.status(201).json({ grantedRewards });
	}
}

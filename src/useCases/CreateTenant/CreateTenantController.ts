import type { Request, Response } from "express";
import type { CreateTenantUseCase } from "./CreateTenantUseCase";

export class CreateTenantController {
	constructor(private createTenantUseCase: CreateTenantUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { name, slug } = request.body;

		const result = await this.createTenantUseCase.execute({ name, slug });

		return response.status(201).json(result);
	}
}

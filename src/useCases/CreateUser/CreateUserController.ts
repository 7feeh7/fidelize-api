import type { Request, Response } from "express";
import type { CreateUserUseCase } from "./CreateUserUseCase";

export class CreateUserController {
	constructor(private createUserUseCase: CreateUserUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { name, email, password, tenantId, role } = request.body;

		await this.createUserUseCase.execute({
			name,
			email,
			password,
			tenantId,
			role,
		});

		return response.status(201).json();
	}
}

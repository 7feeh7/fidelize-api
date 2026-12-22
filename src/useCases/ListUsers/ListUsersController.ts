import type { Request, Response } from "express";
import type { ListUsersUseCase } from "./ListUsersUseCase";

export class ListUsersController {
	constructor(private listUsersUseCase: ListUsersUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const result = await this.listUsersUseCase.execute(request.auth.tenantId);

		return response.status(200).json(result);
	}
}

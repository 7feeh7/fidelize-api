import type { Request, Response } from "express";
import { readBearerToken } from "@/utils/readBearerToken";
import { readRouteParam } from "@/utils/readRouteParam";
import type { UpdateUserUseCase } from "./UpdateUserUseCase";

export class UpdateUserController {
	constructor(private updateUserUseCase: UpdateUserUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const accessToken = readBearerToken(request.headers.authorization);
		const { name, email, password } = request.body;

		await this.updateUserUseCase.execute({
			accessToken,
			userId: readRouteParam(request.params.id, "id"),
			name,
			email,
			password,
		});

		return response.status(204).send();
	}
}

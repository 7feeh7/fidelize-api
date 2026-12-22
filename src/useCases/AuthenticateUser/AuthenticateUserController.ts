import type { Request, Response } from "express";
import { ValidationError } from "@/errors/ValidationError";
import type { AuthenticateUserUseCase } from "./AuthenticateUserUseCase";

export class AuthenticateUserController {
	constructor(private authenticateUserUseCase: AuthenticateUserUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const { email, password } = request.body;

		if (!email || !password) {
			throw new ValidationError("E-mail e senha são obrigatórios");
		}

		const result = await this.authenticateUserUseCase.execute({
			email,
			password,
		});

		return response.status(200).json(result);
	}
}

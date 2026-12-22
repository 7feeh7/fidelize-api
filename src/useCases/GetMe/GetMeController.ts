import type { Request, Response } from "express";
import { readBearerToken } from "@/utils/readBearerToken";
import type { GetMeUseCase } from "./GetMeUseCase";

export class GetMeController {
	constructor(private getMeUseCase: GetMeUseCase) {}

	async handle(request: Request, response: Response): Promise<Response> {
		const accessToken = readBearerToken(request.headers.authorization);
		const result = await this.getMeUseCase.execute(accessToken);
		return response.status(200).json(result);
	}
}

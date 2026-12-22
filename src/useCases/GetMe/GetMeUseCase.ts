import { NotFoundError } from "@/errors/NotFoundError";
import {
	TOKEN_NOT_PROVIDED_MESSAGE,
	UnauthorizedError,
} from "@/errors/UnauthorizedError";
import type { ITokenProvider } from "@/providers/ITokenProvider";
import type { IUsersRepository } from "@/repositories/IUsersRepository";
import type { IGetMeResponseDTO } from "./GetMeDTO";

const USER_NOT_FOUND_MESSAGE = "Usuário não encontrado";

export class GetMeUseCase {
	constructor(
		private usersRepository: IUsersRepository,
		private tokenProvider: ITokenProvider,
	) {}

	async execute(accessToken: string): Promise<IGetMeResponseDTO> {
		if (!accessToken?.trim()) {
			throw new UnauthorizedError(TOKEN_NOT_PROVIDED_MESSAGE);
		}

		const payload = this.tokenProvider.verifyAccessToken(accessToken);
		const user = await this.usersRepository.findById(
			payload.tenantId,
			payload.sub,
		);

		if (!user?.id) {
			throw new NotFoundError(USER_NOT_FOUND_MESSAGE);
		}

		return {
			id: user.id,
			name: user.name,
			email: user.email,
		};
	}
}

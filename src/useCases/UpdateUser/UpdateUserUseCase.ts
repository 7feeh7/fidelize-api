import { ForbiddenError } from "@/errors/ForbiddenError";
import { NotFoundError } from "@/errors/NotFoundError";
import {
	TOKEN_NOT_PROVIDED_MESSAGE,
	UnauthorizedError,
} from "@/errors/UnauthorizedError";
import { ValidationError } from "@/errors/ValidationError";
import type { IHashProvider } from "@/providers/IHashProvider";
import type { ITokenProvider } from "@/providers/ITokenProvider";
import type { IUsersRepository } from "@/repositories/IUsersRepository";
import type { IUpdateUserRequestDTO } from "./UpdateUserDTO";

const USER_NOT_FOUND_MESSAGE = "Usuário não encontrado";
const FORBIDDEN_MESSAGE = "Você não tem permissão para atualizar este usuário";

export class UpdateUserUseCase {
	constructor(
		private usersRepository: IUsersRepository,
		private tokenProvider: ITokenProvider,
		private hashProvider: IHashProvider,
	) {}

	async execute(data: IUpdateUserRequestDTO): Promise<void> {
		if (!data.accessToken?.trim()) {
			throw new UnauthorizedError(TOKEN_NOT_PROVIDED_MESSAGE);
		}

		const userId = data.userId?.trim();
		if (!userId) {
			throw new ValidationError("Usuário inválido");
		}

		const name = data.name?.trim();
		const email = data.email?.trim().toLowerCase();

		if (!name) {
			throw new ValidationError("Informe o nome");
		}

		if (!email) {
			throw new ValidationError("Informe o e-mail");
		}

		const payload = this.tokenProvider.verifyAccessToken(data.accessToken);

		if (payload.sub !== userId) {
			throw new ForbiddenError(FORBIDDEN_MESSAGE);
		}

		const user = await this.usersRepository.findById(payload.tenantId, userId);

		if (!user?.id) {
			throw new NotFoundError(USER_NOT_FOUND_MESSAGE);
		}

		if (email !== user.email) {
			const emailInUse = await this.usersRepository.findByEmail(email);
			if (emailInUse && emailInUse.id !== user.id) {
				throw new ValidationError("O usuário já existe");
			}
		}

		user.name = name;
		user.email = email;

		const plainPassword = data.password?.trim();
		if (plainPassword) {
			user.password = await this.hashProvider.generateHash(plainPassword);
		}

		await this.usersRepository.update(payload.tenantId, user);
	}
}

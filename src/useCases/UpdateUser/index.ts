import { env } from "@/config/env";
import { connection } from "@/database/connection";
import { BcryptHashProvider } from "@/providers/implementations/BcryptHashProvider";
import { JwtTokenProvider } from "@/providers/implementations/JwtTokenProvider";
import { PostgresUsersRepository } from "@/repositories/implementations/PostgresUsersRepository";
import { UpdateUserController } from "./UpdateUserController";
import { UpdateUserUseCase } from "./UpdateUserUseCase";

const postgresUsersRepository = new PostgresUsersRepository(connection);
const jwtTokenProvider = new JwtTokenProvider(
	env.JWT_SECRET,
	env.JWT_EXPIRES_IN,
	env.JWT_REFRESH_EXPIRES_IN,
);
const bcryptHashProvider = new BcryptHashProvider();

const updateUserUseCase = new UpdateUserUseCase(
	postgresUsersRepository,
	jwtTokenProvider,
	bcryptHashProvider,
);
const updateUserController = new UpdateUserController(updateUserUseCase);

export { updateUserController, updateUserUseCase };

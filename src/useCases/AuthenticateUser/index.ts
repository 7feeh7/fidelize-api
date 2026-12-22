import { env } from "@/config/env";
import { connection } from "@/database/connection";
import { BcryptHashProvider } from "@/providers/implementations/BcryptHashProvider";
import { JwtTokenProvider } from "@/providers/implementations/JwtTokenProvider";
import { PostgresTenantsRepository } from "@/repositories/implementations/PostgresTenantsRepository";
import { PostgresUsersRepository } from "@/repositories/implementations/PostgresUsersRepository";
import { AuthenticateUserController } from "./AuthenticateUserController";
import { AuthenticateUserUseCase } from "./AuthenticateUserUseCase";

const postgresUsersRepository = new PostgresUsersRepository(connection);
const bcryptHashProvider = new BcryptHashProvider();
const jwtTokenProvider = new JwtTokenProvider(
	env.JWT_SECRET,
	env.JWT_EXPIRES_IN,
	env.JWT_REFRESH_EXPIRES_IN,
);

const authenticateUserUseCase = new AuthenticateUserUseCase(
	postgresUsersRepository,
	bcryptHashProvider,
	jwtTokenProvider,
	new PostgresTenantsRepository(connection),
);
const authenticateUserController = new AuthenticateUserController(
	authenticateUserUseCase,
);

export { authenticateUserController, authenticateUserUseCase };

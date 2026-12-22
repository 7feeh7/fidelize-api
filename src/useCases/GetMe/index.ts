import { env } from "@/config/env";
import { connection } from "@/database/connection";
import { JwtTokenProvider } from "@/providers/implementations/JwtTokenProvider";
import { PostgresUsersRepository } from "@/repositories/implementations/PostgresUsersRepository";
import { GetMeController } from "./GetMeController";
import { GetMeUseCase } from "./GetMeUseCase";

const postgresUsersRepository = new PostgresUsersRepository(connection);
const jwtTokenProvider = new JwtTokenProvider(
	env.JWT_SECRET,
	env.JWT_EXPIRES_IN,
	env.JWT_REFRESH_EXPIRES_IN,
);

const getMeUseCase = new GetMeUseCase(
	postgresUsersRepository,
	jwtTokenProvider,
);
const getMeController = new GetMeController(getMeUseCase);

export { getMeController, getMeUseCase };

import { connection } from "@/database/connection";
import { loggerProvider } from "@/providers/loggerProvider";
import { PostgresTenantsRepository } from "@/repositories/implementations/PostgresTenantsRepository";
import { expireCustomerRewardsUseCase } from "../ExpireCustomerRewards";
import { generateBirthdaysUseCase } from "../GenerateBirthdays";
import { generateReturnRemindersUseCase } from "../GenerateReturnReminders";
import { RunDailyRoutineUseCase } from "./RunDailyRoutineUseCase";

const postgresTenantsRepository = new PostgresTenantsRepository(connection);

const runDailyRoutineUseCase = new RunDailyRoutineUseCase(
	postgresTenantsRepository,
	expireCustomerRewardsUseCase,
	generateReturnRemindersUseCase,
	generateBirthdaysUseCase,
	loggerProvider,
);

export { runDailyRoutineUseCase };

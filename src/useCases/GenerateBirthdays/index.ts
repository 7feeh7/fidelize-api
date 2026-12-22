import { connection } from "@/database/connection";
import { loggerProvider } from "@/providers/loggerProvider";
import { PostgresBirthdaysRepository } from "@/repositories/implementations/PostgresBirthdaysRepository";
import { PostgresCustomerRewardsRepository } from "@/repositories/implementations/PostgresCustomerRewardsRepository";
import { PostgresLoyaltyRulesRepository } from "@/repositories/implementations/PostgresLoyaltyRulesRepository";
import { PostgresMessagesRepository } from "@/repositories/implementations/PostgresMessagesRepository";
import { PostgresMessageTemplatesRepository } from "@/repositories/implementations/PostgresMessageTemplatesRepository";
import { createBuildMessageTemplateVariableValuesService } from "@/services/createBuildMessageTemplateVariableValuesService";
import { GenerateBirthdaysUseCase } from "./GenerateBirthdaysUseCase";

const postgresMessageTemplatesRepository =
	new PostgresMessageTemplatesRepository(connection);
const postgresLoyaltyRulesRepository = new PostgresLoyaltyRulesRepository(
	connection,
);
const postgresBirthdaysRepository = new PostgresBirthdaysRepository(connection);
const postgresCustomerRewardsRepository = new PostgresCustomerRewardsRepository(
	connection,
);
const postgresMessagesRepository = new PostgresMessagesRepository(connection);

const generateBirthdaysUseCase = new GenerateBirthdaysUseCase(
	postgresMessageTemplatesRepository,
	postgresLoyaltyRulesRepository,
	postgresBirthdaysRepository,
	postgresCustomerRewardsRepository,
	postgresMessagesRepository,
	createBuildMessageTemplateVariableValuesService(),
	loggerProvider,
);

export { generateBirthdaysUseCase };

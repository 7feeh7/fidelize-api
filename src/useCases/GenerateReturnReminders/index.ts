import { connection } from "@/database/connection";
import { loggerProvider } from "@/providers/loggerProvider";
import { PostgresMessagesRepository } from "@/repositories/implementations/PostgresMessagesRepository";
import { PostgresMessageTemplatesRepository } from "@/repositories/implementations/PostgresMessageTemplatesRepository";
import { PostgresReturnRemindersRepository } from "@/repositories/implementations/PostgresReturnRemindersRepository";
import { createBuildMessageTemplateVariableValuesService } from "@/services/createBuildMessageTemplateVariableValuesService";
import { GenerateReturnRemindersUseCase } from "./GenerateReturnRemindersUseCase";

const postgresMessageTemplatesRepository =
	new PostgresMessageTemplatesRepository(connection);
const postgresReturnRemindersRepository = new PostgresReturnRemindersRepository(
	connection,
);
const postgresMessagesRepository = new PostgresMessagesRepository(connection);

const generateReturnRemindersUseCase = new GenerateReturnRemindersUseCase(
	postgresMessageTemplatesRepository,
	postgresReturnRemindersRepository,
	postgresMessagesRepository,
	createBuildMessageTemplateVariableValuesService(),
	loggerProvider,
);

export { generateReturnRemindersUseCase };

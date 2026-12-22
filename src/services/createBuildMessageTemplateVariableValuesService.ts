import { connection } from "@/database/connection";
import { PostgresAppointmentsRepository } from "@/repositories/implementations/PostgresAppointmentsRepository";
import { PostgresCustomerRewardsRepository } from "@/repositories/implementations/PostgresCustomerRewardsRepository";
import { PostgresCustomersRepository } from "@/repositories/implementations/PostgresCustomersRepository";
import { PostgresTenantsRepository } from "@/repositories/implementations/PostgresTenantsRepository";
import { BuildMessageTemplateVariableValuesService } from "./BuildMessageTemplateVariableValuesService";

export function createBuildMessageTemplateVariableValuesService(): BuildMessageTemplateVariableValuesService {
	return new BuildMessageTemplateVariableValuesService(
		new PostgresCustomersRepository(connection),
		new PostgresAppointmentsRepository(connection),
		new PostgresCustomerRewardsRepository(connection),
		new PostgresTenantsRepository(connection),
	);
}

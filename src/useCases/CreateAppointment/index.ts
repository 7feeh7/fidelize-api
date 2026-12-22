import { connection } from "@/database/connection";
import { KnexTransactionProvider } from "@/providers/implementations/KnexTransactionProvider";
import { PostgresAppointmentsRepository } from "@/repositories/implementations/PostgresAppointmentsRepository";
import { PostgresCustomerRewardsRepository } from "@/repositories/implementations/PostgresCustomerRewardsRepository";
import { PostgresCustomersRepository } from "@/repositories/implementations/PostgresCustomersRepository";
import { PostgresReferralsRepository } from "@/repositories/implementations/PostgresReferralsRepository";
import { PostgresServicesRepository } from "@/repositories/implementations/PostgresServicesRepository";
import { PostgresUsersRepository } from "@/repositories/implementations/PostgresUsersRepository";
import { CustomerRewardUsageService } from "@/services/CustomerRewardUsageService";
import { createGrantCustomerRewardsService } from "@/services/createGrantCustomerRewardsService";
import { CreateAppointmentController } from "./CreateAppointmentController";
import { CreateAppointmentUseCase } from "./CreateAppointmentUseCase";

const postgresAppointmentsRepository = new PostgresAppointmentsRepository(
	connection,
);
const postgresCustomersRepository = new PostgresCustomersRepository(connection);
const postgresServicesRepository = new PostgresServicesRepository(connection);
const postgresUsersRepository = new PostgresUsersRepository(connection);
const postgresReferralsRepository = new PostgresReferralsRepository(connection);
const postgresCustomerRewardsRepository = new PostgresCustomerRewardsRepository(
	connection,
);

const createAppointmentUseCase = new CreateAppointmentUseCase(
	postgresAppointmentsRepository,
	postgresCustomersRepository,
	postgresServicesRepository,
	postgresUsersRepository,
	postgresReferralsRepository,
	postgresCustomerRewardsRepository,
	createGrantCustomerRewardsService(connection),
	new CustomerRewardUsageService(),
	new KnexTransactionProvider(connection),
);
const createAppointmentController = new CreateAppointmentController(
	createAppointmentUseCase,
);

export { createAppointmentController, createAppointmentUseCase };

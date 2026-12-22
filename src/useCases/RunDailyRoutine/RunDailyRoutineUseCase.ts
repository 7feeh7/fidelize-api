import type { Tenant } from "@/entities/Tenant";
import type { ILoggerProvider } from "@/providers/ILoggerProvider";
import type { ITenantsRepository } from "@/repositories/ITenantsRepository";
import type { ExpireCustomerRewardsUseCase } from "../ExpireCustomerRewards/ExpireCustomerRewardsUseCase";
import type { GenerateBirthdaysUseCase } from "../GenerateBirthdays/GenerateBirthdaysUseCase";
import type { GenerateReturnRemindersUseCase } from "../GenerateReturnReminders/GenerateReturnRemindersUseCase";
import type {
	IRunDailyRoutineResponseDTO,
	TenantDailyRoutineResultDTO,
} from "./RunDailyRoutineDTO";

export class RunDailyRoutineUseCase {
	constructor(
		private tenantsRepository: ITenantsRepository,
		private expireCustomerRewardsUseCase: ExpireCustomerRewardsUseCase,
		private generateReturnRemindersUseCase: GenerateReturnRemindersUseCase,
		private generateBirthdaysUseCase: GenerateBirthdaysUseCase,
		private loggerProvider: ILoggerProvider,
	) {}

	async execute(): Promise<IRunDailyRoutineResponseDTO> {
		const tenants = await this.tenantsRepository.listWithAccess();
		const results: TenantDailyRoutineResultDTO[] = [];
		const failedTenantIds: string[] = [];

		for (const tenant of tenants) {
			try {
				results.push(await this.runForTenant(tenant));
			} catch (error) {
				failedTenantIds.push(tenant.id as string);
				this.loggerProvider.error("Falha na rotina diaria do negocio", {
					err: error,
					tenantId: tenant.id,
				});
			}
		}

		// Mantém a invocação marcada como erro, depois de tentar todos os negócios.
		if (failedTenantIds.length > 0) {
			throw new Error(
				`Rotina diária falhou em ${failedTenantIds.length} de ${tenants.length} negócios`,
			);
		}

		return { tenants: results, failedTenantIds };
	}

	private async runForTenant(
		tenant: Tenant,
	): Promise<TenantDailyRoutineResultDTO> {
		const tenantId = tenant.id as string;
		const expireCustomerRewards =
			await this.expireCustomerRewardsUseCase.execute(tenant);
		const returnReminders =
			await this.generateReturnRemindersUseCase.execute(tenant);
		const birthdays = await this.generateBirthdaysUseCase.execute(tenant);

		this.loggerProvider.info("Beneficios expirados na rotina diaria", {
			tenantId,
			step: "expire-customer-rewards",
			expiredCount: expireCustomerRewards.expiredCount,
			executedAt: expireCustomerRewards.executedAt.toISOString(),
		});

		this.loggerProvider.info("Lembretes de retorno gerados na rotina diaria", {
			tenantId,
			step: "return-reminders",
			generatedCount: returnReminders.generatedCount,
			executedAt: returnReminders.executedAt.toISOString(),
		});

		this.loggerProvider.info("Aniversarios processados na rotina diaria", {
			tenantId,
			step: "birthdays",
			generatedCount: birthdays.generatedCount,
			grantedCount: birthdays.grantedCount,
			executedAt: birthdays.executedAt.toISOString(),
		});

		return { tenantId, expireCustomerRewards, returnReminders, birthdays };
	}
}

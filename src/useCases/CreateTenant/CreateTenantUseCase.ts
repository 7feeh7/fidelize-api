import { DEFAULT_MESSAGE_TEMPLATES } from "@/config/defaultMessageTemplates";
import { MessageTemplate } from "@/entities/MessageTemplate";
import { Tenant } from "@/entities/Tenant";
import { ValidationError } from "@/errors/ValidationError";
import type { ITransactionProvider } from "@/providers/ITransactionProvider";
import type { IMessageTemplatesRepository } from "@/repositories/IMessageTemplatesRepository";
import {
	type ITenantsRepository,
	SLUG_IN_USE_MESSAGE,
} from "@/repositories/ITenantsRepository";
import type {
	ICreateTenantRequestDTO,
	ICreateTenantResponseDTO,
} from "./CreateTenantDTO";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_NAME_LENGTH = 255;
const MAX_SLUG_LENGTH = 60;

export class CreateTenantUseCase {
	constructor(
		private tenantsRepository: ITenantsRepository,
		private messageTemplatesRepository: IMessageTemplatesRepository,
		private transactionProvider: ITransactionProvider,
	) {}

	async execute(
		data: ICreateTenantRequestDTO,
	): Promise<ICreateTenantResponseDTO> {
		const name = data.name?.trim();
		const slug = data.slug?.trim();

		if (!name || name.length > MAX_NAME_LENGTH) {
			throw new ValidationError("Nome do negócio inválido");
		}

		if (!slug || slug.length > MAX_SLUG_LENGTH || !SLUG_PATTERN.test(slug)) {
			throw new ValidationError(
				"Slug inválido: use letras minúsculas, números e hífens",
			);
		}

		if (await this.tenantsRepository.findBySlug(slug)) {
			throw new ValidationError(SLUG_IN_USE_MESSAGE);
		}

		const tenant = new Tenant({ name, slug, status: "TRIAL" });
		const tenantId = tenant.id as string;

		await this.transactionProvider.runInTransaction(async () => {
			await this.tenantsRepository.save(tenant);

			for (const template of DEFAULT_MESSAGE_TEMPLATES) {
				await this.messageTemplatesRepository.save(
					tenantId,
					new MessageTemplate({ ...template, active: true }),
				);
			}
		});

		return { id: tenantId };
	}
}

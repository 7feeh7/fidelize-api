import {
	TENANT_STATUSES_WITH_ACCESS,
	Tenant,
	type TenantStatus,
} from "@/entities/Tenant";
import { ValidationError } from "@/errors/ValidationError";
import { isPostgresUniqueViolation } from "@/utils/isPostgresUniqueViolation";
import {
	type ITenantsRepository,
	SLUG_IN_USE_MESSAGE,
} from "../ITenantsRepository";
import { PostgresRepository } from "./PostgresRepository";

function mapRowToTenant(row: Record<string, unknown>): Tenant {
	return new Tenant(
		{
			name: row.name as string,
			slug: row.slug as string,
			status: row.status as TenantStatus,
		},
		row.id as string,
	);
}

export class PostgresTenantsRepository
	extends PostgresRepository
	implements ITenantsRepository
{
	async save(tenant: Tenant): Promise<void> {
		try {
			await this.connection("tenants").insert({
				id: tenant.id,
				name: tenant.name,
				slug: tenant.slug,
				status: tenant.status,
			});
		} catch (error) {
			if (isPostgresUniqueViolation(error)) {
				throw new ValidationError(SLUG_IN_USE_MESSAGE);
			}

			throw error;
		}
	}

	async findById(id: string): Promise<Tenant | null> {
		const row = await this.connection("tenants").where({ id }).first();

		return row ? mapRowToTenant(row) : null;
	}

	async findBySlug(slug: string): Promise<Tenant | null> {
		const row = await this.connection("tenants").where({ slug }).first();

		return row ? mapRowToTenant(row) : null;
	}

	async listWithAccess(): Promise<Tenant[]> {
		const rows = await this.connection("tenants")
			.whereIn("status", TENANT_STATUSES_WITH_ACCESS)
			.orderBy("created_at", "asc");

		return rows.map((row) => mapRowToTenant(row));
	}
}

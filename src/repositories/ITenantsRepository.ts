import type { Tenant } from "@/entities/Tenant";

export const SLUG_IN_USE_MESSAGE = "O slug já está em uso";

export interface ITenantsRepository {
	save(tenant: Tenant): Promise<void>;
	findById(id: string): Promise<Tenant | null>;
	findBySlug(slug: string): Promise<Tenant | null>;
	listWithAccess(): Promise<Tenant[]>;
}

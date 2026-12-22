export interface IGenerateBirthdaysResponseDTO {
	generatedCount: number;
	grantedCount: number;
	skippedNoActiveTemplate: boolean;
	skippedNoActiveRule: boolean;
	executedAt: Date;
}

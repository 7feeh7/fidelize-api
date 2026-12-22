import { createBuildMessageTemplateVariableValuesService } from "./createBuildMessageTemplateVariableValuesService";
import { FillMessageTemplateService } from "./FillMessageTemplateService";

export function createFillMessageTemplateService(): FillMessageTemplateService {
	return new FillMessageTemplateService(
		createBuildMessageTemplateVariableValuesService(),
	);
}

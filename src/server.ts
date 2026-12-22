import { logger } from "@/providers/implementations/PinoLogger";
import { app } from "./app";
import { env } from "./config/env";

app.listen(env.PORT, () => {
	logger.info(`Server running on port: ${env.PORT}`);
});

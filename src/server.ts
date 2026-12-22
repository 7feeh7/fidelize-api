import { loggerProvider } from "@/providers/loggerProvider";
import { app } from "./app";
import { env } from "./config/env";

app.listen(env.PORT, () => {
	loggerProvider.info(`Server running on port: ${env.PORT}`);
});

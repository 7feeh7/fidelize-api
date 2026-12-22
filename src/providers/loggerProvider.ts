import { env } from "@/config/env";
import { PinoLoggerProvider } from "./implementations/PinoLoggerProvider";

// Instância única: em development, cada instância do Pino abre um transport próprio.
export const loggerProvider = new PinoLoggerProvider(env);

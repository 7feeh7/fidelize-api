import pino, { type Logger, type LoggerOptions } from "pino";
import type { ILoggerProvider, LogContext } from "../ILoggerProvider";

export interface LoggerConfig {
	LOG_LEVEL: string;
	NODE_ENV: string;
}

export function resolveLoggerOptions(config: LoggerConfig): LoggerOptions {
	// `detail` do Postgres pode trazer a linha inteira que falhou, com dados pessoais.
	const options: LoggerOptions = {
		level: config.LOG_LEVEL,
		redact: ["err.detail"],
	};

	if (config.NODE_ENV === "development") {
		options.transport = {
			target: "pino-pretty",
			options: {
				colorize: true,
				translateTime: "yyyy-mm-dd HH:MM:ss",
				ignore: "pid,hostname",
				sync: true,
			},
		};
	}

	return options;
}

export class PinoLoggerProvider implements ILoggerProvider {
	private logger: Logger;

	constructor(config: LoggerConfig) {
		this.logger = pino(resolveLoggerOptions(config));
	}

	info(message: string, context: LogContext = {}): void {
		this.logger.info(context, message);
	}

	warn(message: string, context: LogContext = {}): void {
		this.logger.warn(context, message);
	}

	error(message: string, context: LogContext = {}): void {
		this.logger.error(context, message);
	}
}

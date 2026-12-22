import { AppError } from "./AppError";

export const TOKEN_NOT_PROVIDED_MESSAGE = "Token não informado";
export const INVALID_TOKEN_MESSAGE = "Token inválido";

export class UnauthorizedError extends AppError {}

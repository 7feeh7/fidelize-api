# API HTTP

## Autenticação

A API usa JWT no header `Authorization: Bearer <access_token>`.

A única rota HTTP pública é a `POST /login`.

### Rotas protegidas

Respostas de não autorizado seguem o padrão REST:

| Situação                         | Status | Corpo                                  |
| -------------------------------- | ------ | -------------------------------------- |
| Token ausente ou header inválido | `401`  | `{ "message": "Token não informado" }` |
| Token expirado ou inválido       | `401`  | `{ "message": "Token inválido" }`      |

## Erros

Toda resposta de erro tratada pela API tem o corpo `{ "message": "<texto em português>" }`.

| Status | Quando                                                                      | Mensagem                                         |
| ------ | --------------------------------------------------------------------------- | ------------------------------------------------ |
| `400`  | Validação ou regra de negócio, incluindo "não encontrado" e "já existe"     | Descreve o problema                              |
| `400`  | JSON malformado no corpo                                                    | `Requisição inválida`                            |
| `401`  | Token ausente ou inválido; credenciais inválidas no `POST /login`           | Ver [Rotas protegidas](#rotas-protegidas)        |
| `403`  | Papel sem permissão, negócio sem acesso ou alteração de outro usuário       | Descreve o problema                              |
| `404`  | Usuário não encontrado em `GET /me` e `PATCH /users/:id`                    | `Usuário não encontrado`                         |
| `500`  | Erro não previsto (bug, falha de banco)                                     | `Erro interno do servidor`                       |

- O `500` nunca expõe a mensagem original; o erro completo vai para o log.
- Outros erros `4xx` do Express (ex.: `413`, corpo grande demais) mantêm o status, com a mensagem `Requisição inválida`.
- O front encerra a sessão em qualquer `401`: nunca use esse status para regra de negócio.

### Como lançar um erro

Lance uma classe de `src/errors/`; o middleware `errorHandler` define o status. Um `Error` comum vira `500`.

| Classe              | Status |
| ------------------- | ------ |
| `ValidationError`   | `400`  |
| `UnauthorizedError` | `401`  |
| `ForbiddenError`    | `403`  |
| `NotFoundError`     | `404`  |

# DocFlow — instalação e operação

Sistema de tramitação de documentos entre setores, com controle de acesso, histórico e arquivos privados na nuvem.

## Arquitetura

- Frontend: Next.js, TypeScript, Material UI e Axios.
- Backend: NestJS, TypeScript, Prisma e PostgreSQL.
- Armazenamento: Supabase Storage, bucket privado.
- Sessão: JWT na API e cookie HttpOnly no frontend.
- Testes: Jest e Supertest.

Estrutura: `api/` (backend, migrations e testes), `app/` (frontend).

## Pré-requisitos

Node.js 22 (ambiente validado: 22.17.0), npm, Git e um projeto PostgreSQL/Supabase dedicado. Não é necessário Docker.

## Instalação local (PowerShell)

Clone o repositório e entre na raiz:

```powershell
git clone https://github.com/Luan-Cruz/docflow.git
cd docflow
```

Configure um banco separado para desenvolvimento/homologação. No Supabase, crie um bucket privado chamado `documents`. Não habilite acesso público aos arquivos.

### Backend

```powershell
cd api
npm ci
Copy-Item .env.example .env
```

Edite `api/.env` em seu editor, com os valores do seu ambiente:

| Variável | Finalidade |
|---|---|
| DATABASE_URL | URL de conexão PostgreSQL do ambiente. |
| JWT_SECRET | Segredo aleatório e exclusivo do ambiente. |
| PORT | Porta HTTP da API (3001 por padrão). |
| SUPABASE_URL | URL do projeto Supabase. |
| SUPABASE_SECRET_KEY | Chave de servidor do Supabase; nunca expor no frontend. |
| SUPABASE_STORAGE_BUCKET | Nome do bucket privado (documents). |

Se o arquivo `prisma7.config.ts` requerer uma URL adicional para migrations, configure também a variável indicada nele. Use uma conexão adequada para migrations e para o ambiente escolhido. Não copie o banco de produção para testes.

Para gerar um segredo JWT localmente:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Guarde o resultado no arquivo .env, não no Git nem em mensagens.

Em um banco NOVO e dedicado, aplique as migrations existentes e gere o client:

```powershell
npx prisma migrate deploy --config prisma7.config.ts
npm run prisma:generate
npx prisma migrate status --config prisma7.config.ts
```

Não rode migrations em produção sem revisão e backup. Não use reset ou migrate dev para apagar ou alterar dados de um ambiente existente.

### Inicialização do primeiro administrador (apenas banco novo)

```powershell
node scripts/bootstrap-admin.cjs admin@exemplo.com
```

Substitua o e-mail pelo endereço real do administrador. Confirme o host/banco exibidos e digite CRIAR somente se for um banco novo. O script recusa a execução se houver usuários, cria o perfil administrativo, os módulos e os seis setores e gera uma senha aleatória para o primeiro administrador. A senha aparece uma única vez; guarde-a de forma segura. Não compartilhe prints com credenciais.

O administrador começa sem setores vinculados. Após entrar na interface, vá a Usuários, edite o acesso do administrador e escolha os setores necessários. Não existe bypass administrativo: o acesso a documentos depende do perfil e do vínculo com o setor ativo.

Inicie a API:

```powershell
npm run start:dev
```

API local: http://localhost:3001.

### Frontend

Em outro terminal, na raiz do repositório:

```powershell
cd app
npm ci
Copy-Item .env.example .env.local
npm run dev
```

O arquivo `app/.env.local` deve apontar API_URL para o endereço da API acessível pelo servidor Next.js. Para uso local: http://localhost:3001. Acesse http://localhost:3000.

Nunca prefixe credenciais de servidor com NEXT_PUBLIC_. Não versione arquivos .env ou .env.local preenchidos.

## Fluxo de uso

1. Cadastre os usuários e configure seus perfis, permissões e setores.
2. Na tela Documentos, cadastre um PDF (até 10 MB) e informe o setor de origem.
3. Envie o documento a outro setor.
4. Um usuário autorizado do setor destinatário confirma o recebimento.
5. Após receber, ele pode encaminhar ou devolver ao setor remetente anterior.
6. Consulte o histórico e baixe o PDF conforme as permissões do setor atual.

Estados: rascunho, aguardando recebimento e recebido. Recebido não significa processo encerrado. As tramitações registram ator, setores e data; o controle de versão evita sobrescrever uma alteração concorrente.

## Testes e build

Na pasta api:

```powershell
npm test -- --runInBand
npm run test:e2e
npm run build
```

Na pasta app:

```powershell
npm run build
```

Validação em 26/12/2026: 115 testes unitários e 41 testes HTTP de integração aprovados, além dos builds de backend e frontend e testes manuais com o banco/Storage de desenvolvimento. Os testes de integração simulam Prisma e Storage; não substituem testes com o serviço real. O script de inicialização deve ser validado separadamente em um banco descartável.

## Checklist antes de publicar

- Use ambiente de homologação/produção próprio, credenciais novas e HTTPS.
- Revise e restrinja acesso de papéis anônimos/autenticados do Supabase às tabelas da aplicação; confirme RLS e ausência de políticas públicas indevidas. A aplicação utiliza sua própria autenticação e API.
- Mantenha o bucket privado; confirme que somente a API tem acesso administrativo aos arquivos. O download usa URL assinada de curta duração.
- Confirme que a plataforma de hospedagem aceita as requisições multipart de até 10 MB de arquivo, considerando o tamanho adicional do formulário.
- Configure backups do PostgreSQL e Storage, monitoração e limite de tentativas de autenticação antes de expor o serviço à internet.
- Faça o teste completo com dois usuários em setores diferentes e com um perfil somente leitura.
- Revise os arquivos versionados para assegurar que não há chaves nem senhas. Apenas os modelos .env.example devem ser públicos.

Limitações do MVP: somente PDF, com validação básica de tipo e assinatura (não é análise antivírus); não há fluxo separado de encerramento nem rotina de recuperação de senha. O download pode manter o nome interno do armazenamento. O ambiente de produção não foi provisionado nem auditado por esta validação.
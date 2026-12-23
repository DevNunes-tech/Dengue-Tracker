<div align="center">

# 🦟 Dengue Tracker

**Plataforma colaborativa de monitoramento de focos do mosquito _Aedes aegypti_**

Cidadãos reportam focos de dengue com geolocalização e foto; os dados viram
mapa, estatísticas e inteligência para ações de saúde pública.

[![Status](https://img.shields.io/badge/status-em_produ%C3%A7%C3%A3o-brightgreen?style=for-the-badge)](https://dengue-tracker.vercel.app)
[![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express_5-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org)

[**🌐 Aplicação**](https://dengue-tracker.vercel.app) ·
[**🔌 API (status)**](https://dengue-tracker-backend.onrender.com/api/v1/status) ·
[**📦 Repositório**](https://github.com/DevNunes-tech/Dengue-Tracker)

</div>

---

## 📑 Sumário

- [Visão geral](#-visão-geral)
- [Funcionalidades](#-funcionalidades)
- [Arquitetura](#-arquitetura)
- [Stack tecnológica](#-stack-tecnológica)
- [Estrutura do repositório](#-estrutura-do-repositório)
- [Como rodar localmente](#-como-rodar-localmente)
- [Variáveis de ambiente](#-variáveis-de-ambiente)
- [Banco de dados e migrations](#-banco-de-dados-e-migrations)
- [API REST](#-api-rest)
- [Autenticação e segurança](#-autenticação-e-segurança)
- [Testes e qualidade](#-testes-e-qualidade)
- [Deploy](#-deploy)
- [Engenharia de software e vibe coding](#-engenharia-de-software-e-vibe-coding)
- [Roadmap](#-roadmap)
- [Licença](#-licença)

---

## 🎯 Visão geral

O **Dengue Tracker** é um sistema full-stack de vigilância participativa em
saúde: qualquer pessoa cadastrada pode registrar um foco de dengue no mapa,
com descrição, nível de risco e foto do local. Os registros alimentam um
mapa interativo e um painel de estatísticas que ajudam a visualizar onde o
mosquito está se proliferando.

O projeto é um **monorepo com aplicações isoladas**: `backend/` e
`frontend/` têm `package.json`, dependências e ciclo de vida próprios (sem
npm workspaces), o que permite deploy, escala e manutenção independentes.

| Ambiente | URL | Hospedagem |
| --- | --- | --- |
| Frontend (produção) | https://dengue-tracker.vercel.app | Vercel |
| API (produção) | https://dengue-tracker-backend.onrender.com | Render |
| Banco de dados | PostgreSQL gerenciado | Neon |
| Fotos dos focos | Armazenamento de imagens | Cloudinary |

> ⚠️ O backend roda no plano gratuito do Render, que hiberna após
> inatividade: a primeira requisição pode levar ~50s para responder.

---

## ✨ Funcionalidades

- **Mapa interativo** de focos com Leaflet, em tempo real.
- **Reporte georreferenciado**: latitude/longitude, endereço, bairro,
  descrição e nível de risco (`low` · `medium` · `high`).
- **Upload de foto** do foco para o Cloudinary, com validação de tipo/tamanho.
- **Ciclo de vida do foco**: criar, editar, atualizar risco, marcar como
  resolvido e excluir (somente o dono).
- **Busca por proximidade** (`/nearby`) e **estatísticas** agregadas
  (`/statistics`).
- **Autenticação completa**:
  - cadastro e login tradicionais por e-mail/senha (bcrypt + JWT);
  - login social com **Google** e **Facebook** (token validado no servidor);
  - recuperação de senha por código enviado por e-mail;
  - verificação de e-mail por link com token.
- **Rate limiting** por tipo de operação (login, escrita, leitura, e-mail).
- **Validação de entrada** em todas as rotas (express-validator), incluindo
  validação matemática de CPF.

---

## 🏗️ Arquitetura

```mermaid
flowchart LR
    subgraph Cliente
        FE["Frontend SPA<br/>React 19 + TypeScript + Vite<br/>(Vercel)"]
    end

    subgraph Servidor
        API["API REST<br/>Node.js + Express 5<br/>(Render)"]
        AUTH["Auth<br/>JWT · bcrypt · OAuth<br/>Google / Facebook"]
        API --- AUTH
    end

    DB[("PostgreSQL<br/>(Neon)<br/>via Sequelize")]
    CLD[("Cloudinary<br/>fotos dos focos")]
    SMTP["SMTP Gmail<br/>e-mails transacionais"]

    FE -- "HTTPS / JSON<br/>Authorization: Bearer" --> API
    API --> DB
    API --> CLD
    API --> SMTP
```

**Decisões de arquitetura**

- **API versionada** em `/api/v1`, com contrato de resposta estável
  (`status`, `message`, `data`, `token`) — o frontend depende dele.
- **Camadas no backend**: `routes → middlewares (validação/rate-limit) →
  controllers → services → models (Sequelize)`. Regra de negócio não mora
  na rota; acesso a dados não mora no controller.
- **Segurança por padrão nos models**: o `defaultScope` do `User` exclui
  senha, tokens e CPF de qualquer consulta; o hash só é carregado com o
  scope explícito `withPassword`. Tokens de verificação e códigos de reset
  são gravados como **hash SHA-256** — o valor puro só existe no e-mail.
- **Schema evolui por migration idempotente** executada a cada deploy
  (`scripts/migrate.js`): adiciona colunas/tabelas ausentes sem apagar
  dados. Em produção o Sequelize **não** roda `sync({ alter })`.
- **Frontend tipado de ponta a ponta**: o build roda `tsc -b && vite build`,
  então erro de tipo quebra o deploy em vez de ir para produção.

---

## 🛠️ Stack tecnológica

| Camada | Tecnologias |
| --- | --- |
| **Frontend** | React 19 · TypeScript · Vite · React Router 7 · Leaflet / React Leaflet · Lucide |
| **Backend** | Node.js · Express 5 · Sequelize 6 · JWT · bcryptjs · express-validator · express-rate-limit · Helmet · Multer · Nodemailer |
| **Dados** | PostgreSQL (Neon) · Cloudinary (fotos) |
| **Infra** | Vercel (frontend) · Render via Blueprint `render.yaml` (backend) |
| **Qualidade** | Jest (testes do backend) · ESLint (frontend) · TypeScript strict no build |

---

## 📁 Estrutura do repositório

```text
Dengue-Tracker/
├── render.yaml                  # Blueprint do backend no Render (infra como código)
├── backend/                     # API REST (Node.js + Express)
│   ├── scripts/
│   │   ├── initDb.js            # cria tabelas ausentes (uso pontual)
│   │   └── migrate.js           # migration idempotente executada no deploy
│   ├── src/
│   │   ├── app.js               # montagem do Express (CORS, helmet, rotas)
│   │   ├── server.js            # bootstrap: conexão, retry e shutdown gracioso
│   │   ├── config/              # banco, JWT, e-mail, passport
│   │   ├── controllers/         # auth, usuários, focos de dengue
│   │   ├── middlewares/         # validação, rate-limit, upload, erros
│   │   ├── models/              # User, DengueFocus, PasswordReset
│   │   ├── routes/v1/           # rotas versionadas da API
│   │   ├── services/            # e-mail, login social, imagens (Cloudinary)
│   │   └── utils/               # helpers (hash de token, etc.)
│   └── tests/                   # testes automatizados (Jest)
└── frontend/                    # SPA (React + TypeScript + Vite)
    └── src/
        ├── components/          # mapa, login, modais, dashboard
        ├── config/              # URL da API e constantes
        ├── context/             # estado global de autenticação
        ├── hooks/               # consumo de dados e estatísticas
        ├── pages/               # telas da aplicação
        ├── styles/              # CSS da aplicação
        └── types/               # tipos compartilhados do domínio
```

---

## 🚀 Como rodar localmente

### Pré-requisitos

- Node.js 20+ e npm
- Um PostgreSQL acessível (local ou [Neon](https://neon.tech) gratuito)

### 1. Clone e instale

```bash
git clone https://github.com/DevNunes-tech/Dengue-Tracker.git
cd Dengue-Tracker

cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure o ambiente

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Preencha no mínimo `DATABASE_URL` e `JWT_SECRET` no backend. As demais
variáveis são opcionais e degradam com elegância: sem e-mail, a recuperação
de senha retorna erro de configuração; sem Google/Facebook, os botões
sociais nem aparecem; sem Cloudinary, o upload de foto falha de forma controlada.

### 3. Prepare o banco e suba a API

```bash
cd backend
npm run db:migrate   # cria/atualiza o schema (idempotente)
npm run dev          # http://localhost:3000 (nodemon)
```

Confira: `GET http://localhost:3000/api/v1/status` deve retornar
`{"status":"online","checks":{"database":"ok"},...}`.

### 4. Suba o frontend

```bash
cd frontend
npm run dev          # http://localhost:5173
```

---

## 🔐 Variáveis de ambiente

> Nunca commite um `.env` real. Os arquivos `.env.example` documentam cada
> variável e o que acontece quando ela falta.

### Backend (`backend/.env`)

| Variável | Obrigatória | Descrição |
| --- | :---: | --- |
| `DATABASE_URL` | ✅ | String de conexão do PostgreSQL (Neon). |
| `JWT_SECRET` | ✅ | Segredo de assinatura dos tokens JWT. |
| `JWT_EXPIRES_IN` | — | Validade do token (padrão `7d`). |
| `PORT` | — | Porta da API (o Render injeta a dele). |
| `NODE_ENV` | — | `development` ou `production`. |
| `FRONTEND_URL` | ✅ em prod | Origem liberada no CORS e usada nos redirects. |
| `BACKEND_URL` | ✅ em prod | URL pública da API (links de verificação). |
| `EMAIL_USER` / `EMAIL_PASS` | — | Gmail + senha de app para e-mails transacionais. |
| `GOOGLE_CLIENT_ID` | — | Client ID OAuth; o backend valida a audiência do token. O client secret **não** é usado neste fluxo. |
| `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` | — | App do Meta for Developers (Facebook Login). |
| `CLOUDINARY_CLOUD_NAME` | — | Nome da conta Cloudinary (fotos dos focos). |
| `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | — | Credenciais da API do Cloudinary; o secret assina upload/exclusão no servidor. |

### Frontend (`frontend/.env`)

| Variável | Obrigatória | Descrição |
| --- | :---: | --- |
| `VITE_API_URL` | ✅ | URL base da API (sem barra no final). |
| `VITE_GOOGLE_CLIENT_ID` | — | Mesmo Client ID do backend; sem ela o botão do Google some. |
| `VITE_FACEBOOK_APP_ID` | — | Mesmo App ID do backend; sem ela o botão do Facebook some. |

> Variáveis `VITE_*` são embutidas no build: alterou na Vercel, precisa de
> **redeploy** para valer.

---

## 🗄️ Banco de dados e migrations

- Models Sequelize: `User`, `DengueFocus` e `PasswordReset`.
- Contas sociais podem não ter senha nem CPF (`password`/`cpf` anuláveis,
  identificados por `provider` + `provider_id`).
- **`npm run db:migrate`** é a migration oficial: idempotente, segura para
  rodar a cada deploy, renomeia tabelas legadas, adiciona colunas ausentes
  e cria tabelas que faltam — sem nunca apagar dados.
- **`npm run db:init`** cria apenas tabelas ausentes (uso pontual em banco
  novo).
- Em desenvolvimento o servidor usa `sync({ alter: true })` para agilidade;
  em produção, somente a migration.

---

## 🔌 API REST

Base: `/api/v1` · Respostas sempre no formato
`{ "status": "success" | "error", "message": "...", "data": { ... } }`
(login inclui também `token`). Rotas marcadas com 🔒 exigem
`Authorization: Bearer <token>`.

### Autenticação e usuários

| Método | Rota | Auth | Descrição |
| --- | --- | :---: | --- |
| `GET` | `/status` | — | Health check (API + banco). |
| `POST` | `/users` | — | Cadastro tradicional (nome, e-mail, CPF, senha). |
| `POST` | `/auth/login` | — | Login por e-mail/senha → JWT. |
| `POST` | `/auth/google` | — | Login Google (access token validado no servidor). |
| `POST` | `/auth/facebook` | — | Login Facebook (access token validado no servidor). |
| `GET` | `/auth/verify-email/:token` | — | Verificação de e-mail (redirect p/ frontend). |
| `POST` | `/auth/resend-verification` | — | Reenvia o e-mail de verificação. |
| `POST` | `/auth/forgot-password` | — | Envia código de recuperação por e-mail. |
| `POST` | `/auth/reset-password` | — | Redefine a senha com o código recebido. |
| `GET` | `/users/me` | 🔒 | Perfil do usuário autenticado. |
| `GET` | `/users` · `/users/:id` | 🔒 | Lista/consulta usuários. |
| `PATCH` | `/users/:id` | 🔒 | Atualiza nome/e-mail. |
| `PATCH` | `/users/:id/password` | 🔒 | Troca a senha. |
| `DELETE` | `/users/:id` | 🔒 | Exclui a conta e todos os dados dela. |

### Focos de dengue

| Método | Rota | Auth | Descrição |
| --- | --- | :---: | --- |
| `GET` | `/dengue-focuses` | 🔒 | Lista os focos (mapa). |
| `GET` | `/dengue-focuses/statistics` | 🔒 | Estatísticas agregadas. |
| `GET` | `/dengue-focuses/nearby` | 🔒 | Focos próximos a uma coordenada. |
| `GET` | `/dengue-focuses/my-focuses` | 🔒 | Focos do usuário autenticado. |
| `GET` | `/dengue-focuses/:id` | 🔒 | Detalhe de um foco. |
| `POST` | `/dengue-focuses` | 🔒 | Cria foco (multipart, foto opcional). |
| `PATCH` | `/dengue-focuses/:id` | 🔒 | Edita foco do dono (foto opcional). |
| `PATCH` | `/dengue-focuses/:id/resolve` | 🔒 | Marca como resolvido. |
| `PATCH` | `/dengue-focuses/:id/risk-level` | 🔒 | Atualiza o nível de risco. |
| `DELETE` | `/dengue-focuses/:id` | 🔒 | Exclui foco do dono. |

---

## 🛡️ Autenticação e segurança

- **Senhas** com bcrypt; contas sociais comparam contra um hash dummy para
  não vazar existência da conta por timing.
- **JWT** assinado com `JWT_SECRET`, validade configurável (`7d`).
- **Tokens sensíveis hasheados** (SHA-256) em repouso: verificação de
  e-mail e código de reset nunca ficam em texto puro no banco.
- **Login social validado no servidor**: o access token do Google/Facebook
  é conferido contra a audiência/app configurados antes de criar sessão.
- **Rate limiting** dedicado para login, cadastro, escrita, leitura e
  envio de e-mail; **Helmet** e **CORS restrito** à origem do frontend
  (localhost só fora de produção).
- **Upload** com validação de tipo/tamanho; foto antiga só é apagada do Cloudinary
  depois que o banco confirma a atualização.
- **Segredos fora do código**: tudo por variável de ambiente; `.env`
  ignorado pelo Git.

---

## ✅ Testes e qualidade

```bash
cd backend && npm test        # Jest: autenticação tradicional e social
cd frontend && npm run lint   # ESLint
cd frontend && npm run build  # tsc -b && vite build (tipos validados)
```

Critério de pronto de qualquer alteração: testes do backend verdes, lint sem
erros e build do frontend concluído — com a saída real conferida, não
presumida.

---

## 🌐 Deploy

### Frontend — Vercel

Integração contínua com o GitHub: push na `main` publica. Variáveis
`VITE_*` ficam em **Settings → Environment Variables** e só entram em novo
deploy.

### Backend — Render (Blueprint)

A infraestrutura é código: o [`render.yaml`](render.yaml) da raiz define o
serviço `dengue-tracker-backend`, build, start
(`node scripts/migrate.js && npm start`), health check em
`/api/v1/status` e as variáveis não secretas. `JWT_SECRET` é gerado pelo
Render; os segredos (`DATABASE_URL`, e-mail, OAuth, Cloudinary) são preenchidos
no painel e nunca passam pelo repositório.

Para recriar o serviço do zero: **Render → New → Blueprint → conectar este
repositório → preencher os segredos → Deploy**. Push na `main` redeploya
automaticamente, e a migration roda antes do servidor subir.

---

## 🤖 Engenharia de software e vibe coding

Este projeto é desenvolvido com **vibe coding assistido por IA** — e
justamente por isso segue um processo rígido de engenharia. IA escreve
rápido; quem garante qualidade é o processo:

### Regras de ouro (inegociáveis)

1. **Não alterar o contrato JSON da API** (`status`, `message`, `data`,
   `token`) — o frontend depende dele.
2. **Não alterar rotas existentes**; funcionalidade nova entra em rota nova,
   em paralelo.
3. **Nenhuma dependência nova** sem justificativa registrada.
4. **Login tradicional por e-mail/senha nunca é removido**, mesmo com
   login social ativo.
5. **Segredo nunca vai para o chat nem para o Git** — só para o painel do
   provedor ou cofre de credenciais.

### Fluxo de trabalho

```text
analisar → planejar → implementar em fatias pequenas → testar → revisar o diff → commitar
```

- **Análise antes de código**: entender o problema, mapear arquivos
  afetados e riscos antes de editar qualquer linha.
- **Critérios de aceite verificáveis** em cada tarefa (ex.: "login retorna
  401 para credencial inválida e 200 com token para a válida"), nunca
  pedidos vagos.
- **Evidência, não promessa**: toda entrega mostra a saída real de testes,
  lint e build. "Deve funcionar" não é entrega.
- **Revisão humana do diff**: a IA propõe, o desenvolvedor lê, questiona e
  aprova. Commit explica **o porquê**, não só o quê.
- **TODOs honestos**: dívida técnica fica registrada no código com contexto
  (`TODO(produto)`, `TODO(segurança)`) em vez de escondida.
- **Auditorias periódicas**: varredura de código morto, funções chamadas
  que não existem, vazamento de dados e regressões — com relatório final
  de correções, remoções e dependências externas.

### Prompt engineering aplicado

- Contexto completo no pedido: stack, restrições, arquivos relevantes e o
  que **não** pode mudar.
- Escopo fatiado por fase/commit, com ponto de verificação entre elas.
- Proibição explícita de inventar: o que não foi feito ou não pôde ser
  verificado é reportado como tal.

---

## 🗺️ Roadmap

- [ ] Publicar o app OAuth do Google (página de privacidade + branding)
      para liberar o login social além dos usuários de teste.
- [x] Configurar e-mail transacional e Facebook Login em produção.
- [ ] Configurar Cloudinary em produção (upload de foto sem cartão).
- [ ] Migrations versionadas (substituir a migration idempotente única).
- [ ] Restringir exposição de e-mails em `GET /users` e nas listagens de
      focos (privacidade/LGPD).
- [ ] Revogação de JWT no logout (blacklist) e refresh token.
- [ ] Remover dependências sem uso.
- [ ] CI no GitHub Actions (testes, lint e build a cada push).
- [ ] Code-splitting do bundle do frontend.

---

## 📄 Licença

Distribuído sob a licença **ISC**. Veja o campo `license` nos
`package.json` de cada aplicação.

<div align="center">

Desenvolvido com foco em **saúde pública e tecnologia social** 🦟

</div>

# 🦟 Dengue Tracker

![Dengue Tracker Banner](https://img.shields.io/badge/Status-Conclu%C3%ADdo-green?style=for-the-badge)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Render-46E3B7?style=for-the-badge&logo=render&logoColor=white)

O **Dengue Tracker** é uma plataforma colaborativa de monitoramento e combate à dengue. O sistema permite que cidadãos reportem focos do mosquito *Aedes aegypti* em tempo real, fornecendo dados georreferenciados essenciais para ações de saúde pública.

---

## 🚀 Funcionalidades Principais

- **Mapeamento Interativo**: Visualização de focos em tempo real utilizando Leaflet.
- **Reporte com Fotos**: Upload de imagens diretamente do local do foco para melhor identificação.
- **Níveis de Risco**: Classificação de focos por gravidade (Baixo, Médio, Alto).
- **Gamificação e Engajamento**: Sistema de cadastro simplificado com feedback imediato.
- **Dashboard de Estatísticas**: Monitoramento de dados globais e locais sobre a propagação.
- **Sistema de Autenticação Seguro**: Login e registro utilizando JWT (JSON Web Tokens).

---

## 🏗️ Arquitetura do Sistema

A solução utiliza uma arquitetura full-stack moderna e escalável:

*   **Backend (Render)**: API RESTful construída com **Node.js** e **Express**. Utiliza **Sequelize ORM** para comunicação com o banco **PostgreSQL**.
*   **Frontend (Vercel)**: Aplicação Single Page Application (SPA) desenvolvida com **React 18** e **TypeScript**, otimizada pelo **Vite**.

### 📁 Principais Diretórios

```text
Dengue-Tracker/
├── backend/                # API e Lógica de Servidor
│   ├── src/
│   │   ├── config/         # Configurações (DB, JWT, SMTP)
│   │   ├── controllers/    # Lógica de Negócio (Auth, Focos, Usuários)
│   │   ├── models/         # Modelagem do Banco de Dados
│   │   └── services/       # Serviços (Envio de E-mail)
│   └── scripts/            # Scripts administrativos do backend
├── frontend/               # Interface do Usuário
│   ├── src/
│   │   ├── components/     # Modais, Mapas e UI Dinâmica
│   │   ├── config/         # Configuração centralizada da API
│   │   ├── hooks/          # Hooks para consumo de dados e estatísticas
│   │   └── context/        # Gerenciamento global de autenticação
```

---

## 🛠️ Tecnologias Utilizadas

### Frontend
- React 18 / TypeScript / Vite
- Leaflet (Mapas Interativos)
- Lucide React (Ícones)
- CSS3 Moderno (Glassmorphism & Animações)

### Backend
- Node.js / Express
- PostgreSQL / Sequelize ORM
- JWT (Autenticação)
- Nodemailer (Notificações por E-mail)
- Multer (Processamento de Uploads)

---

## ⚙️ Configuração do Ambiente

Backend e frontend mantêm dependências isoladas, sem npm workspaces. Instale e
execute cada aplicação a partir da própria pasta:

```bash
cd backend && npm install
cd ../frontend && npm install
```

O projeto utiliza variáveis de ambiente para gerenciar diferentes contextos (Desenvolvimento/Produção).

### Variáveis Necessárias (Backend)
- `DATABASE_URL`: URL de conexão do PostgreSQL.
- `JWT_SECRET`: Chave secreta para criptografia de tokens.
- `JWT_EXPIRES_IN`: Tempo de expiração do token (ex: `7d`).
- `FRONTEND_URL`: URL da aplicação React no Vercel.
- `EMAIL_USER` / `EMAIL_PASS`: Credenciais para notificações (Gmail App Password).
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: credenciais OAuth do Google.
- `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET`: credenciais da aplicação Meta.

### Variáveis Necessárias (Frontend)
- `VITE_API_URL`: URL do backend hospedado no Render.
- `VITE_GOOGLE_CLIENT_ID`: mesmo Client ID do Google configurado no backend.
- `VITE_FACEBOOK_APP_ID`: mesmo App ID do Facebook configurado no backend.

O Google precisa ter a origem do frontend autorizada nas credenciais OAuth. No
Meta for Developers, habilite Facebook Login para Web e cadastre a URL do
frontend como domínio/origem permitida.

Antes do deploy, aplique a alteração de esquema para permitir contas sociais
sem senha ou CPF:

```sql
ALTER TABLE "Users"
  ALTER COLUMN "password" DROP NOT NULL,
  ALTER COLUMN "cpf" DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS "provider" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "provider_id" VARCHAR(255);
```

### Neon (PostgreSQL)

Atualize as variáveis do PostgreSQL no arquivo de ambiente do backend antes de
iniciar a API:

```bash
cd backend
neon env pull --file .env --service postgres
npm start
```

Para compilar o frontend:

```bash
cd frontend
npm run build
```

### Inicializar o banco de dados

Com `backend/.env` apontando para o banco PostgreSQL correto, execute uma vez:

```bash
cd backend
npm run db:init
```

O comando cria as tabelas ausentes sem alterar as já existentes. Confirme a `DATABASE_URL` antes de executá-lo; mudanças futuras no esquema devem ser aplicadas com migrations.

---

## 🌐 Deploy

Atualmente o projeto está configurado para:
- **Frontend**: Hospedado no **Vercel** com integração contínua via GitHub.
- **Backend**: Hospedado no **Render** como um Web Service conectado ao PostgreSQL.

### Recriar o backend no Render

Se `https://dengue-tracker-backend.onrender.com/api/v1/status` responder 404
(`x-render-routing: no-server`), o serviço não existe mais no Render e o
frontend fica sem API. Para recriar:

1. Render Dashboard → **New → Blueprint** → conectar este repositório.
   O `render.yaml` da raiz cria o serviço `dengue-tracker-backend`
   (o nome precisa ser esse para a URL casar com o `VITE_API_URL` da Vercel).
2. Preencher no painel as variáveis marcadas com `sync: false` no blueprint
   (no mínimo `DATABASE_URL` do Neon; `JWT_SECRET` é gerado automaticamente).
3. Com as tabelas ainda inexistentes no banco, rodar uma vez
   `cd backend && npm run db:init` com o `backend/.env` apontando para o
   banco de produção (em produção o servidor não roda `sync`).
4. Conferir `GET /api/v1/status` retornando `{"status":"online",...}`.

Na Vercel, o frontend precisa de `VITE_API_URL=https://dengue-tracker-backend.onrender.com`
(e `VITE_GOOGLE_CLIENT_ID`/`VITE_FACEBOOK_APP_ID` para os botões sociais
aparecerem); variável `VITE_*` só entra em novo deploy.

---
<p align="center">Desenvolvido com foco na saúde pública e tecnologia social.</p>

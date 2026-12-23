require('dotenv').config();

const app = require('./app');
const { connectDB, sequelize } = require('./config/database');

// ============================================================
// PORT
// ============================================================
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
if (Number.isNaN(PORT) || PORT < 1 || PORT > 65535) {
  console.error('PORT inválido');
  process.exit(1);
}

// ============================================================
// SHUTDOWN
// ============================================================
let server;
let shuttingDown = false;

const gracefulShutdown = async (signal, exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`[shutdown] Recebido ${signal}. Encerrando...`);

  // Timeout de segurança: se algo travar, força exit.
  const forceTimeout = setTimeout(() => {
    console.error('[shutdown] Timeout. Forçando exit.');
    process.exit(1);
  }, 15000);

  // 1. Para de aceitar novos requests e espera os em andamento.
  if (server) {
    await new Promise((resolve) => {
      server.close(() => {
        console.log('[shutdown] Servidor HTTP fechado.');
        resolve();
      });
    });
  }

  // 2. Fecha o banco.
  try {
    await sequelize.close();
    console.log('[shutdown] Conexão com PostgreSQL fechada.');
  } catch (err) {
    console.error('[shutdown] Erro ao fechar DB:', err);
  }

  clearTimeout(forceTimeout);
  process.exit(exitCode);
};

// ============================================================
// HANDLERS GLOBAIS (antes de startServer, pra não perder sinais)
// ============================================================
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
  // Estado pode estar inconsistente: encerra e deixa o orquestrador reiniciar.
  gracefulShutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err);
  gracefulShutdown('uncaughtException', 1);
});

// ============================================================
// START
// ============================================================
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const startServer = async () => {
  try {
    // Retry com backoff: o banco pode demorar pra subir junto do deploy.
    const maxAttempts = 5;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await connectDB();
        break;
      } catch (err) {
        console.error(
          `[startServer] Tentativa ${attempt}/${maxAttempts} falhou: ${err.message}`
        );
        if (attempt === maxAttempts) throw err;
        await sleep(3000 * attempt);
      }
    }

    // TODO(db): EM PRODUÇÃO, NÃO USAR sync({ alter: true }).
    // Isso pode dropar colunas, recriar índices e corromper dados.
    // O correto é migrations (sequelize-cli) aplicadas ANTES do deploy.
    if (process.env.NODE_ENV !== 'production') {
      await sequelize.sync({ alter: true });
      console.log('[dev] Modelos sincronizados (alter: true).');
    } else {
      console.log('[prod] Schema gerenciado por migrations (sync desabilitado).');
    }

    server = app.listen(PORT, () => {
      console.log(
        `[server] Rodando em http://localhost:${PORT} (env=${process.env.NODE_ENV || 'development'})`
      );
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`[server] Porta ${PORT} já está em uso.`);
        process.exit(1);
      }
      throw err;
    });
  } catch (error) {
    console.error('[startServer] Erro fatal:', error);
    process.exit(1);
  }
};

startServer();

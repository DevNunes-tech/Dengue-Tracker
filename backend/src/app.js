const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const passport = require('./config/passport');

const v1Routes = require('./routes/v1');

const app = express();

// ============================================================
// SEGURANÇA / HEADERS
// ============================================================
app.disable('x-powered-by');
app.use(helmet());

// ============================================================
// CORS
// ============================================================
const allowedOrigins = [
  process.env.FRONTEND_URL,
  ...(process.env.NODE_ENV === 'production'
    ? []
    : ['http://localhost:5173', 'http://localhost:3000']),
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Requests sem Origin (curl, Postman, health checks, SSR) → libera.
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error(`Origem não permitida: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// ============================================================
// PARSERS
// ============================================================
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(passport.initialize());

// ============================================================
// LOGGER
// ============================================================
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// ============================================================
// TRUST PROXY
// ============================================================
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// ============================================================
// ROTAS
// ============================================================
app.use('/api/v1', v1Routes);

// Health check / boas-vindas
app.get('/', (req, res) => {
  res.json({ message: 'Bem-vindo à API do Dengue Tracker!' });
});

// ============================================================
// 404 HANDLER (DEPOIS de todas as rotas)
// ============================================================
app.use((req, res) => {
  return res.status(404).json({
    status: 'error',
    message: `Rota não encontrada: ${req.method} ${req.originalUrl}`,
  });
});

// ============================================================
// ERROR HANDLER (POR ÚLTIMO)
// ============================================================
app.use((err, req, res, next) => {
  console.error('[errorHandler]', err.message);
  if (process.env.NODE_ENV !== 'production') {
    console.error(err.stack);
  }

  // Multer (upload de fotos)
  if (err.name === 'MulterError') {
    return res.status(400).json({
      status: 'error',
      message: err.message,
    });
  }

  if (err.message === 'Apenas JPG, PNG, WEBP ou GIF são permitidos') {
    return res.status(400).json({ status: 'error', message: err.message });
  }

  // Sequelize
  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      status: 'error',
      message: err.errors?.[0]?.message || 'Dados inválidos',
    });
  }
  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(400).json({
      status: 'error',
      message: 'Dados já existem no sistema',
    });
  }

  // CORS
  if (err.message?.startsWith('Origem não permitida')) {
    return res.status(403).json({
      status: 'error',
      message: 'Origem não permitida',
    });
  }

  // Fallback
  return res.status(500).json({
    status: 'error',
    message: 'Ocorreu um erro interno no servidor',
  });
});

module.exports = app;

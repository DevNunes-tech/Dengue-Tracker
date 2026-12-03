const express = require('express');
const { sequelize } = require('../../config/database');

const authRoutes = require('./authRoutes');
const dengueFocusRoutes = require('./dengueFocusRoutes');
const userRoutes = require('./userRoutes');

const router = express.Router();

// ============================================================
// HEALTH CHECK
// ============================================================
// TODO(ops): se o Render fizer health check pesado, cachear por 10-30s
// pra não sobrecarregar o DB.
router.get('/status', async (req, res) => {
  const checks = { database: 'unknown' };
  try {
    await sequelize.authenticate();
    checks.database = 'ok';
  } catch (error) {
    checks.database = 'error';
    console.error('[health.status] DB indisponível:', error.message);
  }

  const allOk = Object.values(checks).every((v) => v === 'ok');
  return res.status(allOk ? 200 : 503).json({
    status: allOk ? 'online' : 'degraded',
    checks,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// ============================================================
// ROTAS
// ============================================================
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/dengue-focuses', dengueFocusRoutes);

module.exports = router;
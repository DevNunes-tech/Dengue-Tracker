const express = require('express');
const rateLimit = require('express-rate-limit');

const { dengueFocusController, authController } = require('../../controllers');
const {
  validateDengueFocusCreation,
  validateDengueFocusUpdate,
  validateRiskLevelUpdate,
  validateNearbySearch,
} = require('../../middlewares/validator');

const router = express.Router();

// ============================================================
// AUTH — todas as rotas exigem autenticação
// ============================================================
router.use(authController.protect);

// ============================================================
// RATE LIMIT — proteção contra criação/edição em massa
// ============================================================
const writeLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 min
  max: 30,             // 30 escritas/min por usuário
  keyGenerator: (req) => `user:${req.user?.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Muitas requisições. Aguarde um instante',
  },
});

const readLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,            // 120 leituras/min por usuário
  keyGenerator: (req) => `user:${req.user?.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Muitas requisições. Aguarde um instante',
  },
});

// ============================================================
// ROTAS DE ESCRITA
// ============================================================
// FIX: require unificado (dengueFocusController + authController).

router.post(
  '/',
  writeLimiter,
  dengueFocusController.uploadPhoto,
  validateDengueFocusCreation,
  dengueFocusController.createDengueFocus
);

router.patch(
  '/:id',
  writeLimiter,
  dengueFocusController.uploadPhoto,
  validateDengueFocusUpdate,
  dengueFocusController.updateDengueFocus
);

router.patch(
  '/:id/resolve',
  writeLimiter,
  dengueFocusController.markAsResolved
);

router.patch(
  '/:id/risk-level',
  writeLimiter,
  validateRiskLevelUpdate,
  dengueFocusController.updateRiskLevel
);

router.delete('/:id', writeLimiter, dengueFocusController.deleteDengueFocus);

// ============================================================
// ROTAS DE LEITURA
// ============================================================
// Ordem importa: rotas específicas antes de /:id.

router.get('/', readLimiter, dengueFocusController.getAllDengueFocuses);
router.get('/statistics', readLimiter, dengueFocusController.getStatistics);

router.get('/nearby', readLimiter, validateNearbySearch, dengueFocusController.getNearbyFocuses);

router.get('/my-focuses', readLimiter, dengueFocusController.getMyDengueFocuses);
router.get('/:id', readLimiter, dengueFocusController.getDengueFocus);

module.exports = router;

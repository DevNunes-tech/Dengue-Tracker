const express = require('express');
const rateLimit = require('express-rate-limit');

const { userController, authController } = require('../../controllers');
const { param, validationResult } = require('express-validator');
const {
  validateUserCreation,
  validateUserUpdate,
  validatePasswordUpdate,
} = require('../../middlewares/validator');

const router = express.Router();

const validateUserId = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ status: 'error', message: 'ID de usuário inválido' });
  }
  return next();
};

// ============================================================
// RATE LIMITS
// ============================================================
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1h
  max: 5,                   // 5 cadastros/h por IP
  keyGenerator: (req) => req.ip,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Muitas tentativas. Tente novamente em 1 hora',
  },
});

const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 5,
  keyGenerator: (req) => `user:${req.user?.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Muitas tentativas. Tente novamente em 15 minutos',
  },
});

const readLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  keyGenerator: (req) => `user:${req.user?.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Muitas requisições. Aguarde um instante',
  },
});

// ============================================================
// ROTA PÚBLICA
// ============================================================
router.post('/', registerLimiter, validateUserCreation, userController.createUser);

// ============================================================
// AUTH — a partir daqui, todas exigem autenticação
// ============================================================
router.use(authController.protect);

// Perfil do próprio usuário logado (antes de /:id)
// TODO(produto): se quiser, mover pra /users/me e ajustar frontend.
router.get('/me', (req, res) => {
  return res.status(200).json({ status: 'success', data: req.user });
});

// TODO(segurança): GET / e GET /:id expõem dados pessoais.
// Decidir: (a) remover, (b) admin only (role), ou (c) limitar campos.
router.get('/', readLimiter, userController.getAllUsers);
router.get('/:id', readLimiter, param('id').isInt({ min: 1 }), validateUserId, userController.getUser);

// Atualizações
router.patch('/:id', param('id').isInt({ min: 1 }), validateUserId, validateUserUpdate, userController.updateUser);
router.patch(
  '/:id/password',
  passwordLimiter,
  param('id').isInt({ min: 1 }),
  validateUserId,
  validatePasswordUpdate,
  userController.updatePassword
);

// Deleção
// TODO(produto): exigir senha no body (DELETE /users/:id { password })
// ou soft delete (deletedAt) com prazo de recuperação.
router.delete('/:id', param('id').isInt({ min: 1 }), validateUserId, userController.deleteUser);

module.exports = router;

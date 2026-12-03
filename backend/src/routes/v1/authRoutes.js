const express = require('express');
const rateLimit = require('express-rate-limit');

const { authController } = require('../../controllers');
const {
  validateLogin,
  validateResendVerification,
  validateForgotPassword,
  validateResetPassword,
  // TODO: criar validateVerificationToken no validator.js
  // validateVerificationToken,
} = require('../../middlewares/validator');

const router = express.Router();

// ============================================================
// RATE LIMITS
// ============================================================
// TODO(ops): em produção, usar store compartilhado (redis) se houver
// múltiplas instâncias. Em memória (padrão), cada instância tem seu contador.

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Muitas tentativas. Tente novamente em 15 minutos',
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Muitas tentativas. Tente novamente em 15 minutos',
  },
});

const emailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1h
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Muitas solicitações. Tente novamente em 1 hora',
  },
});

// ============================================================
// ROTAS
// ============================================================

// Login
router.post('/login', loginLimiter, validateLogin, authController.login);
router.post('/google', authLimiter, authController.googleAuth);
router.post('/facebook', authLimiter, authController.facebookAuth);

// Verificação de e-mail (link clicável → GET + redirect)
// TODO(segurança): adicionar validateVerificationToken quando criarmos.
// TODO(produto): reativar verificação (hoje o createUser seta verified: true).
router.get('/verify-email/:token', authController.verifyEmail);

// Reenvio de verificação (inútil enquanto verified: true no createUser)
// TODO(produto): remover se não for reativar verificação.
router.post(
  '/resend-verification',
  emailLimiter,
  validateResendVerification,
  authController.resendVerificationEmail
);

// Recuperação de senha
router.post(
  '/forgot-password',
  authLimiter,
  validateForgotPassword,
  authController.forgotPassword
);

router.post(
  '/reset-password',
  authLimiter,
  validateResetPassword,
  authController.resetPassword
);

// TODO(segurança): /logout com blacklist de token (redis ou tabela).
// TODO(produto): /refresh-token se quiser refresh token.

module.exports = router;
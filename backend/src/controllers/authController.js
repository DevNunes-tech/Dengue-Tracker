const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { User, PasswordReset, sequelize } = require('../models');
const { hashToken } = require('../utils/hashToken');
const jwtConfig = require('../config/jwt');
const {
  sendVerificationEmail,
  sendPasswordResetCode,
  sendNewPasswordEmail,
} = require('../services/emailService');
const {
  SocialAuthError,
  authenticateGoogleToken,
  authenticateFacebookToken,
} = require('../services/socialAuthService');

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// ============================================================
// HELPERS
// ============================================================

const generateToken = (id) => {
  return jwt.sign({ id }, jwtConfig.secret, {
    expiresIn: jwtConfig.expiresIn,
    algorithm: 'HS256',
  });
};

const serializeUser = (user) => user.toJSON();

/**
 * Gera código numérico de 6 dígitos criptograficamente seguro.
 * Substitui Math.random() (previsível).
 */
const generateResetCode = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

/**
 * Gera senha temporária criptograficamente segura.
 * Substitui Math.random() (previsível).
 */
const generateRandomPassword = (length = 12) => {
  const charset =
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()';
  let password = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    password += charset[bytes[i] % charset.length];
  }
  return password;
};

// ============================================================
// LOGIN
// ============================================================

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Por favor, forneça email e senha',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    // withPassword: o defaultScope exclui a senha; sem o scope o login
    // tradicional nunca encontrava o hash e sempre falhava.
    const user = await User.scope('withPassword').findOne({
      where: { email: normalizedEmail },
    });

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({
        status: 'error',
        message: 'Email ou senha incorretos',
      });
    }

    // TODO(produto): reativar verificação de e-mail em produção.
    // Atualmente comentado para facilitar testes/desenvolvimento.
    // if (!user.verified) {
    //   return res.status(403).json({
    //     status: 'error',
    //     message: 'Por favor, verifique seu email antes de fazer login',
    //   });
    // }

    const token = generateToken(user.id);

    return res.status(200).json({
      status: 'success',
      token,
      data: {
        user: serializeUser(user),
      },
    });
  } catch (error) {
    console.error('[authController.login]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

const authenticateSocialUser = async (req, res, provider) => {
  const accessToken = req.body?.token;
  if (typeof accessToken !== 'string' || !accessToken.trim() || accessToken.length > 8192) {
    return res.status(400).json({
      status: 'error',
      message: 'Token social inválido ou ausente',
    });
  }

  try {
    const authenticate =
      provider === 'google' ? authenticateGoogleToken : authenticateFacebookToken;
    const user = await authenticate(accessToken.trim());
    const token = generateToken(user.id);

    return res.status(200).json({
      status: 'success',
      token,
      data: {
        user: serializeUser(user),
      },
    });
  } catch (error) {
    if (error instanceof SocialAuthError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }

    console.error(`[authController.${provider}Auth]`, error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

exports.googleAuth = (req, res) => authenticateSocialUser(req, res, 'google');
exports.facebookAuth = (req, res) => authenticateSocialUser(req, res, 'facebook');

// ============================================================
// MIDDLEWARE: PROTECT (autenticação)
// ============================================================

exports.protect = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer ')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        status: 'error',
        message: 'Você não está autenticado. Por favor, faça login',
      });
    }

    // Fixa algoritmo para evitar confusão de algoritmo no futuro.
    const decoded = jwt.verify(token, jwtConfig.secret, {
      algorithms: ['HS256'],
    });

    if (!decoded || !decoded.id) {
      return res.status(401).json({
        status: 'error',
        message: 'Token inválido. Por favor, faça login novamente',
      });
    }

    const currentUser = await User.findByPk(decoded.id);
    if (!currentUser) {
      return res.status(401).json({
        status: 'error',
        message: 'O usuário associado a este token não existe mais',
      });
    }

    req.user = currentUser;
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        status: 'error',
        message: 'Token inválido. Por favor, faça login novamente',
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'error',
        message: 'Seu token expirou. Por favor, faça login novamente',
      });
    }

    console.error('[authController.protect]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

// ============================================================
// VERIFICAÇÃO DE E-MAIL
// ============================================================

exports.verifyEmail = async (req, res) => {
  try {
    const { token } = req.params;

    if (!token) {
      // TODO(contrato): padronizar tudo como redirect ou tudo como JSON.
      // Hoje: sucesso redireciona, erro devolve JSON. Ver app.js/frontend.
      return res.redirect(`${FRONTEND_URL}/?verified=false`);
    }

    const user = await User.findOne({
      where: {
        verificationToken: hashToken(token),
        verificationTokenExpires: { [Op.gt]: new Date() },
      },
    });

    if (!user) {
      return res.redirect(`${FRONTEND_URL}/?verified=false`);
    }

    user.verified = true;
    user.verificationToken = null;
    user.verificationTokenExpires = null;
    await user.save();

    return res.redirect(`${FRONTEND_URL}/?verified=true`);
  } catch (error) {
    console.error('[authController.verifyEmail]', error);
    return res.redirect(`${FRONTEND_URL}/?verified=false`);
  }
};

// ============================================================
// REENVIO DE VERIFICAÇÃO
// ============================================================

exports.resendVerificationEmail = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        status: 'error',
        message: 'Por favor, forneça um email',
      });
    }

    const user = await User.findOne({
      where: { email: String(email).trim().toLowerCase() },
    });

    // Anti-enumeração: mesma mensagem exista ou não a conta.
    if (!user || user.verified) {
      return res.status(200).json({
        status: 'success',
        message:
          'Se o email estiver cadastrado e não verificado, enviaremos um novo link',
      });
    }

    const verificationToken = user.generateVerificationToken();
    await user.save();

    await sendVerificationEmail(user.email, user.name, verificationToken);

    return res.status(200).json({
      status: 'success',
      message:
        'Se o email estiver cadastrado e não verificado, enviaremos um novo link',
    });
  } catch (error) {
    console.error('[authController.resendVerificationEmail]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

// ============================================================
// ESQUECI A SENHA
// ============================================================

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        status: 'error',
        message: 'Por favor, forneça um email',
      });
    }

    const user = await User.findOne({
      where: { email: String(email).trim().toLowerCase() },
    });

    // Anti-enumeração: mesma resposta exista ou não a conta verificada.
    if (!user || !user.verified) {
      return res.status(200).json({
        status: 'success',
        message:
          'Se o email estiver cadastrado e verificado, enviaremos um código de recuperação',
      });
    }

    const resetCode = generateResetCode();

    // Invalida códigos anteriores não usados antes de criar novo.
    await PasswordReset.update(
      { used: true },
      { where: { userId: user.id, used: false } }
    );

    await PasswordReset.create({
      userId: user.id,
      token: hashToken(resetCode),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 min
    });

    await sendPasswordResetCode(user.email, user.name, resetCode);

    return res.status(200).json({
      status: 'success',
      message:
        'Se o email estiver cadastrado e verificado, enviaremos um código de recuperação',
    });
  } catch (error) {
    console.error('[authController.forgotPassword]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

// ============================================================
// RESET DE SENHA
// ============================================================

exports.resetPassword = async (req, res) => {
  try {
    const { email, resetCode } = req.body;

    if (!email || !resetCode) {
      return res.status(400).json({
        status: 'error',
        message: 'Por favor, forneça email e código de recuperação',
      });
    }

    const user = await User.findOne({
      where: { email: String(email).trim().toLowerCase() },
    });
    if (!user) {
      // Mantém genérico para não vazar existência de conta.
      return res.status(400).json({
        status: 'error',
        message: 'Código de recuperação inválido ou expirado',
      });
    }

    const passwordReset = await PasswordReset.findOne({
      where: {
        userId: user.id,
        token: hashToken(resetCode),
        used: false,
        expiresAt: { [Op.gt]: new Date() },
      },
      order: [['createdAt', 'DESC']],
    });

    if (!passwordReset) {
      return res.status(400).json({
        status: 'error',
        message: 'Código de recuperação inválido ou expirado',
      });
    }

    const newPassword = generateRandomPassword();
    const consumed = await sequelize.transaction(async (transaction) => {
      const lockedReset = await PasswordReset.findByPk(passwordReset.id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!lockedReset || !lockedReset.isValid()) return false;

      const [affectedRows] = await PasswordReset.update(
        { used: true },
        { where: { id: lockedReset.id, used: false }, transaction }
      );
      if (affectedRows !== 1) return false;

      await PasswordReset.update(
        { used: true },
        { where: { userId: user.id, used: false }, transaction }
      );

      user.password = newPassword;
      await user.save({ transaction });
      return true;
    });

    if (!consumed) {
      return res.status(400).json({
        status: 'error',
        message: 'Código de recuperação inválido ou expirado',
      });
    }

    await sendNewPasswordEmail(user.email, user.name, newPassword);

    return res.status(200).json({
      status: 'success',
      message:
        'Senha redefinida com sucesso. Verifique seu email para a nova senha',
    });
  } catch (error) {
    console.error('[authController.resetPassword]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

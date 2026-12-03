const { User } = require('../models');
const { sendWelcomeEmail } = require('../services/emailService');

const USER_PUBLIC_ATTRS = {
  exclude: ['password', 'verificationToken', 'verificationTokenExpires'],
};

const isSelf = (req) => String(req.user.id) === String(req.params.id);

// ============================================================
// CREATE
// ============================================================

exports.createUser = async (req, res) => {
  try {
    const { name, email, password, cpf } = req.body;

    if (!name || !email || !password || !cpf) {
      return res.status(400).json({
        status: 'error',
        message: 'Nome, email, senha e CPF são obrigatórios',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existingUser = await User.findOne({ where: { email: normalizedEmail } });
    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: 'Este email já está sendo utilizado',
      });
    }

    const formattedCPF = String(cpf).replace(/\D/g, '');
    if (!User.validateCPF(formattedCPF)) {
      return res.status(400).json({
        status: 'error',
        message: 'CPF inválido',
      });
    }

    const existingCPF = await User.scope('withCPF').findOne({
      where: { cpf: formattedCPF },
    });
    if (existingCPF) {
      return res.status(400).json({
        status: 'error',
        message: 'Este CPF já está cadastrado',
      });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password,
      cpf: formattedCPF,
      verified: true,
    });

    sendWelcomeEmail(user.email, user.name).catch((err) =>
      console.error('[userController.createUser] welcome email failed', { message: err.message })
    );

    return res.status(201).json({
      status: 'success',
      message: 'Usuário criado com sucesso! Você já pode entrar na plataforma.',
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        verified: user.verified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
  } catch (error) {
    console.error('[userController.createUser]', error);

    if (error.name === 'SequelizeValidationError') {
      const first = error.errors?.[0]?.message;
      return res.status(400).json({
        status: 'error',
        message: first || 'Dados inválidos',
      });
    }

    if (error.name === 'SequelizeUniqueConstraintError') {
      const field = error.errors?.[0]?.path;
      const message =
        field === 'email'
          ? 'Este email já está sendo utilizado'
          : field === 'cpf'
          ? 'Este CPF já está cadastrado'
          : 'Dados já existem no sistema';
      return res.status(400).json({ status: 'error', message });
    }

    // FIX #9: não expor error.message.
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno do servidor',
    });
  }
};

// ============================================================
// READ
// ============================================================

exports.getAllUsers = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;

    const { count, rows } = await User.findAndCountAll({
      attributes: USER_PUBLIC_ATTRS,
      limit,
      offset,
      order: [['createdAt', 'DESC']],
    });

    return res.status(200).json({
      status: 'success',
      results: rows.length,
      totalCount: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      data: rows,
    });
  } catch (error) {
    console.error('[userController.getAllUsers]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno do servidor',
    });
  }
};

exports.getUser = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: USER_PUBLIC_ATTRS,
    });

    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'Usuário não encontrado',
      });
    }

    return res.status(200).json({ status: 'success', data: user });
  } catch (error) {
    console.error('[userController.getUser]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno do servidor',
    });
  }
};

// ============================================================
// UPDATE — perfil
// ============================================================

exports.updateUser = async (req, res) => {
  try {
    if (!isSelf(req)) {
      return res.status(403).json({
        status: 'error',
        message: 'Você só pode atualizar seu próprio perfil',
      });
    }

    const user = await User.findByPk(req.params.id);
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'Usuário não encontrado',
      });
    }

    const { name, email } = req.body;
    const updateData = {};

    if (name) updateData.name = String(name).trim();

    if (email) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const existing = await User.findOne({
        where: { email: normalizedEmail, id: { [Op.ne]: user.id } },
      });
      if (existing) {
        return res.status(400).json({
          status: 'error',
          message: 'Este email já está sendo utilizado',
        });
      }
      updateData.email = normalizedEmail;
    }

    // FIX #2: usar instância .update() (dispara hooks e evita returning bug).
    if (Object.keys(updateData).length > 0) {
      await user.update(updateData);
    }

    const updatedUser = await User.findByPk(user.id, {
      attributes: USER_PUBLIC_ATTRS,
    });

    return res.status(200).json({ status: 'success', data: updatedUser });
  } catch (error) {
    console.error('[userController.updateUser]', error);

    if (error.name === 'SequelizeValidationError') {
      const first = error.errors?.[0]?.message;
      return res.status(400).json({
        status: 'error',
        message: first || 'Dados inválidos',
      });
    }

    return res.status(500).json({
      status: 'error',
      message: 'Erro interno do servidor',
    });
  }
};

// ============================================================
// UPDATE — senha
// ============================================================

exports.updatePassword = async (req, res) => {
  try {
    // FIX #12: comparação string vs string.
    if (!isSelf(req)) {
      return res.status(403).json({
        status: 'error',
        message: 'Você só pode atualizar sua própria senha',
      });
    }

    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        status: 'error',
        message: 'Por favor, forneça a senha atual e a nova senha',
      });
    }

    const user = await User.scope('withPassword').findByPk(req.params.id);
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'Usuário não encontrado',
      });
    }

    const valid = await user.matchPassword(currentPassword);
    if (!valid) {
      return res.status(401).json({
        status: 'error',
        message: 'Senha atual incorreta',
      });
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({
      status: 'success',
      message: 'Senha atualizada com sucesso',
    });
  } catch (error) {
    console.error('[userController.updatePassword]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno do servidor',
    });
  }
};

// ============================================================
// DELETE
// ============================================================

exports.deleteUser = async (req, res) => {
  try {
    // FIX #12: comparação string vs string.
    if (!isSelf(req)) {
      return res.status(403).json({
        status: 'error',
        message: 'Você só pode excluir seu próprio perfil',
      });
    }

    const result = await User.deleteUserAndData(req.params.id);

    if (!result.success) {
      return res.status(404).json({
        status: 'error',
        message: result.message,
      });
    }

    // FIX #8: 204 não tem body.
    return res.status(204).send();
  } catch (error) {
    console.error('[userController.deleteUser]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno do servidor',
    });
  }
};

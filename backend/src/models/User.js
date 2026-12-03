const { DataTypes, Model } = require('sequelize');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { sequelize } = require('../config/database');

const isValidCPF = (value) => {
  const cpf = String(value || '').replace(/\D/g, '');
  if (!/^\d{11}$/.test(cpf) || /^([0-9])\1{10}$/.test(cpf)) return false;
  const digit = (length) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(cpf[i]) * (length + 1 - i);
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
};

class User extends Model {
  static validateCPF(value) {
    return isValidCPF(value);
  }

  async matchPassword(enteredPassword) {
    if (!this.password) {
      return false;
    }
    return bcrypt.compare(enteredPassword, this.password);
  }

  generateVerificationToken() {
    const token = crypto.randomBytes(32).toString('hex');
    this.verificationToken = token;
    this.verificationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return token;
  }

  static async deleteUserAndData(userId) {
    const user = await User.findByPk(userId);
    if (!user) {
      return { success: false, message: 'Usuário não encontrado' };
    }
    await user.destroy();
    return { success: true };
  }

  // Fix #19: centralizar a omissão de campos sensíveis.
  toJSON() {
    const values = { ...this.get() };
    delete values.password;
    delete values.verificationToken;
    delete values.verificationTokenExpires;
    delete values.cpf;
    return values;
  }
}

User.init({
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: true },
  },
  provider: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  providerId: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'provider_id',
  },
  password: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  cpf: {
    type: DataTypes.STRING,
    allowNull: true,
    unique: true,
    validate: {
      isValidBrazilianCPF(value) {
        if (value != null && value !== '' && !isValidCPF(value)) {
          throw new Error('CPF inválido');
        }
      },
    },
  },
  verified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false,
  },
  verificationToken: {
    type: DataTypes.STRING,
    field: 'verification_token',
  },
  verificationTokenExpires: {
    type: DataTypes.DATE,
    field: 'verification_token_expires',
  },
}, {
  sequelize,
  modelName: 'User',
  tableName: 'Users',
  underscored: true,
  timestamps: true,

  defaultScope: {
    attributes: {
      exclude: ['password', 'cpf', 'verificationToken', 'verificationTokenExpires'],
    },
  },

  scopes: {
    withCPF: {
      attributes: { include: ['cpf'] },
    },
    // Fix #2: scope que o userController.updatePassword espera.
    withPassword: {
      attributes: { include: ['password'] },
    },
  },

  hooks: {
    beforeValidate: (user) => {
      if (user.email) {
        user.email = user.email.trim().toLowerCase();
      }
    },
    beforeSave: async (user) => {
      if (
        user.changed('password') &&
        user.password !== null &&
        user.password !== undefined
      ) {
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(user.password, salt);
      }
    },
  },
});

module.exports = User;

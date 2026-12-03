const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/database');

class PasswordReset extends Model {
  isValid() {
    // Fix #4: defensivo contra expiresAt como string.
    return !this.used && new Date() < new Date(this.expiresAt);
  }
}

PasswordReset.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'user_id',
    references: {
      model: 'Users',
      key: 'id',
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE',
  },
  token: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'expires_at',
  },
  used: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false,      // Fix #2
  },
}, {
  sequelize,
  modelName: 'PasswordReset',
  tableName: 'password_resets',
  timestamps: true,
  underscored: true,
  indexes: [
    // Fix #3: acelera o findOne do authController.resetPassword.
    { fields: ['user_id', 'used'] },
    { fields: ['token'] },
  ],
});

module.exports = PasswordReset;

const { sequelize } = require('../config/database');

const User = require('./User');
const DengueFocus = require('./DengueFocus');
const PasswordReset = require('./passwordReset');

// ============================================================
// ASSOCIAÇÕES
// ============================================================

User.hasMany(DengueFocus, {
  foreignKey: 'userId',
  as: 'foci',
  onDelete: 'CASCADE',
  onUpdate: 'CASCADE',
});

DengueFocus.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user',
  onDelete: 'CASCADE',
  onUpdate: 'CASCADE',
});

User.hasMany(PasswordReset, {
  foreignKey: 'userId',
  as: 'passwordResets',
  onDelete: 'CASCADE',
  onUpdate: 'CASCADE',
});

PasswordReset.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user',
  onDelete: 'CASCADE',
  onUpdate: 'CASCADE',
});

module.exports = {
  sequelize,
  User,
  DengueFocus,
  PasswordReset,
};

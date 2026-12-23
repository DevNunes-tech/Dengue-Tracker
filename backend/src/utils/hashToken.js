const crypto = require('crypto');

// Hash de tokens/códigos guardados no banco: o valor puro só existe
// no e-mail do usuário, nunca em repouso.
const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

module.exports = { hashToken };

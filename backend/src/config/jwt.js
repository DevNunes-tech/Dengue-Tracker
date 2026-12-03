if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET não definida no .env');
  process.exit(1);
}

module.exports = {
  secret: process.env.JWT_SECRET,
  expiresIn: process.env.JWT_EXPIRES_IN || '7d',
};
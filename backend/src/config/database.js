const { Sequelize } = require('sequelize');

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL não definida no .env');
  process.exit(1);
}

const databaseUrl = new URL(process.env.DATABASE_URL);
const isLocalDatabase = ['localhost', '127.0.0.1'].includes(databaseUrl.hostname);

const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',
  logging: false,
  dialectOptions: isLocalDatabase ? {} : { ssl: { require: true } },
  define: {
    timestamps: true,
    underscored: true,
  },
});

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL conectado com sucesso!');
  } catch (error) {
    console.error('Erro ao conectar ao PostgreSQL:', error.message);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };
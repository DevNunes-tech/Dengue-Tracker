require('dotenv').config();

const { sequelize } = require('../src/config/database');
require('../src/models');

const initializeDatabase = async () => {
  try {
    await sequelize.authenticate();
    await sequelize.sync();
    console.log('Tabelas criadas (se ausentes) com sucesso.');
  } catch (error) {
    console.error('Erro ao inicializar o banco de dados:', error);
    process.exitCode = 1;
  } finally {
    try {
      await sequelize.close();
    } catch (error) {
      console.error('Erro ao fechar a conexão com o banco:', error);
      process.exitCode = 1;
    }
  }
};

initializeDatabase();

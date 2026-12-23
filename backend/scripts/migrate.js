require('dotenv').config();

const { sequelize } = require('../src/config/database');
require('../src/models');

// Migração idempotente, segura para rodar a cada deploy:
// - renomeia tabelas legadas (singular) se as atuais ainda não existirem;
// - adiciona colunas novas em tabelas antigas (ex.: provider/provider_id);
// - libera password/cpf nulos para contas sociais;
// - cria tabelas ausentes via sync() sem alter (nunca apaga dados).

const tableExists = async (name) => {
  const [rows] = await sequelize.query(
    'SELECT 1 FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = :name',
    { replacements: { name } }
  );
  return rows.length > 0;
};

const renameLegacyTable = async (legacy, current) => {
  if (!(await tableExists(current)) && (await tableExists(legacy))) {
    console.log(`[migrate] renomeando tabela legada "${legacy}" -> "${current}"`);
    await sequelize.query(`ALTER TABLE "${legacy}" RENAME TO "${current}"`);
  }
};

const addColumnIfMissing = async (table, column, definition) => {
  if (await tableExists(table)) {
    await sequelize.query(
      `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "${column}" ${definition}`
    );
  }
};

const migrate = async () => {
  await sequelize.authenticate();

  await renameLegacyTable('User', 'Users');
  await renameLegacyTable('DengueFocus', 'dengue_focus');
  await renameLegacyTable('DengueFocuses', 'dengue_focus');
  await renameLegacyTable('PasswordResets', 'password_resets');

  await addColumnIfMissing('Users', 'provider', 'VARCHAR(255)');
  await addColumnIfMissing('Users', 'provider_id', 'VARCHAR(255)');
  await addColumnIfMissing('Users', 'verification_token', 'VARCHAR(255)');
  await addColumnIfMissing('Users', 'verification_token_expires', 'TIMESTAMPTZ');

  // Colunas do foco adicionadas depois da criação original da tabela.
  await addColumnIfMissing('dengue_focus', 'neighborhood', 'VARCHAR(255)');
  await addColumnIfMissing('dengue_focus', 'address', 'VARCHAR(255)');
  await addColumnIfMissing('dengue_focus', 'photo_url', 'VARCHAR(255)');

  if (await tableExists('Users')) {
    await sequelize.query('ALTER TABLE "Users" ALTER COLUMN "password" DROP NOT NULL');
    await sequelize.query('ALTER TABLE "Users" ALTER COLUMN "cpf" DROP NOT NULL');
  }

  // Cria o que ainda não existe (tabelas, enums, índices) sem alterar o resto.
  await sequelize.sync();

  console.log('[migrate] schema atualizado com sucesso.');
};

migrate()
  .then(async () => {
    await sequelize.close();
  })
  .catch(async (error) => {
    console.error('[migrate] erro ao migrar o schema:', error);
    try {
      await sequelize.close();
    } catch {
      // conexão já fechada
    }
    process.exit(1);
  });

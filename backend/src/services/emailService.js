const nodemailer = require('nodemailer');

// ============================================================
// TRANSPORTER (singleton)
// ============================================================
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT, 10) || 465,
  secure: process.env.SMTP_SECURE !== 'false',  // default true
  pool: true,             // reusa conexões (evita bloqueio do Gmail)
  maxConnections: 5,
  maxMessages: 100,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ============================================================
// HELPERS
// ============================================================

const getEmailUser = () => process.env.EMAIL_USER;
const getBackendUrl = () => process.env.BACKEND_URL || 'http://localhost:3000';

const assertEmailConfigured = () => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    throw new Error('Serviço de e-mail não configurado (EMAIL_USER/EMAIL_PASS)');
  }
};
const getFrontendUrl = () => process.env.FRONTEND_URL || 'http://localhost:5173';

const escapeHtml = (str) =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// ============================================================
// TEMPLATE BASE
// ============================================================
const baseTemplate = ({ title, name, bodyHtml }) => `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; background-color: #f9f9f9; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; background-color: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.1); }
    .header { background-color: #22c55e; color: white; padding: 30px; text-align: center; }
    .logo { font-size: 32px; font-weight: bold; color: white; margin: 0; }
    .tagline { color: #e0e0e0; margin-top: 5px; }
    .content { padding: 30px; background-color: #fff; }
    h1 { color: #22c55e; margin-top: 0; }
    .message { margin-bottom: 25px; font-size: 16px; }
    .highlight { color: #f44336; font-weight: bold; }
    .footer { background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 14px; color: #757575; }
    .disclaimer { font-size: 13px; margin-top: 15px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 class="logo">Dengue Tracker</h1>
      <p class="tagline">Ajude a comunidade a combater a Dengue!</p>
    </div>
    <div class="content">
      <h1>Olá, ${escapeHtml(name)}!</h1>
      ${bodyHtml}
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Dengue Tracker - Todos os direitos reservados</p>
    </div>
  </div>
</body>
</html>`;

// ============================================================
// WELCOME
// ============================================================
const sendWelcomeEmail = async (email, name) => {
  try {
    assertEmailConfigured();
    const html = baseTemplate({
      title: 'Bem-vindo ao Dengue Tracker',
      name,
      bodyHtml: `
        <p class="message">Seu cadastro foi realizado com sucesso. Estamos felizes em ter você conosco no combate à dengue.</p>
        <p class="message">Agora você já pode acessar a plataforma e começar a monitorar os focos na sua região.</p>
        <div style="text-align:center; margin: 30px 0;">
          <a href="${getFrontendUrl()}/login"
             style="display:inline-block; padding:10px 20px; background-color:#22c55e; color:#fff; text-decoration:none; border-radius:5px; font-weight:bold;">
            Acessar Plataforma
          </a>
        </div>
        <p class="message">Juntos podemos fazer a diferença!</p>
      `,
    });

    const info = await transporter.sendMail({
      from: `"Equipe Dengue Tracker" <${getEmailUser()}>`,
      to: email,
      subject: '🦟 Bem-vindo ao Dengue Tracker',
      text: `Olá, ${name}! Seu cadastro foi realizado com sucesso. Acesse ${getFrontendUrl()}/login para começar.`,
      html,
    });

    console.log(`[emailService] welcome enviado (messageId=${info.messageId})`);
    return true;
  } catch (error) {
    console.error('[emailService.sendWelcomeEmail]', error);
    throw new Error('Falha ao enviar email de boas-vindas');
  }
};

// ============================================================
// PASSWORD RESET CODE
// ============================================================
const sendPasswordResetCode = async (email, name, resetCode) => {
  try {
    assertEmailConfigured();
    const html = baseTemplate({
      title: 'Recuperação de Senha',
      name,
      bodyHtml: `
        <p class="message">Recebemos uma solicitação para redefinir sua senha no Dengue Tracker. Use o código abaixo para confirmar sua identidade:</p>
        <div style="font-size:26px; font-weight:bold; letter-spacing:5px; color:#f44336; text-align:center; padding:15px; margin:20px 0; background:#f9f9f9; border-radius:4px;">
          ${escapeHtml(resetCode)}
        </div>
        <p class="message">Este código é válido por 30 minutos. Se você não solicitou, ignore este email.</p>
        <p class="message"><strong>IMPORTANTE:</strong> Nunca compartilhe este código com outras pessoas.</p>
      `,
    });

    const info = await transporter.sendMail({
      from: `"Equipe Dengue Tracker" <${getEmailUser()}>`,
      to: email,
      subject: '🔐 Recuperação de Senha - Dengue Tracker',
      text: `Olá, ${name}! Seu código de recuperação é: ${resetCode} (válido por 30 minutos).`,
      html,
    });

    console.log(`[emailService] reset code enviado (messageId=${info.messageId})`);
    return true;
  } catch (error) {
    console.error('[emailService.sendPasswordResetCode]', error);
    throw new Error('Falha ao enviar email de recuperação de senha');
  }
};

// ============================================================
// NEW PASSWORD
// ============================================================
// TODO(produto): NÃO enviar senha por email. Preferir fluxo onde o
// usuário escolhe a nova senha no formulário.
const sendNewPasswordEmail = async (email, name, newPassword) => {
  try {
    assertEmailConfigured();
    const html = baseTemplate({
      title: 'Nova Senha',
      name,
      bodyHtml: `
        <p class="message">Sua senha foi redefinida com sucesso. Aqui está sua nova senha temporária:</p>
        <div style="font-size:20px; letter-spacing:2px; color:#333; text-align:center; padding:15px; margin:20px 0; background:#f9f9f9; border:1px dashed #ccc; border-radius:4px;">
          ${escapeHtml(newPassword)}
        </div>
        <p class="message">Recomendamos que você altere esta senha após fazer login.</p>
        <div style="text-align:center;">
          <a href="${getFrontendUrl()}/login"
             style="display:inline-block; background-color:#f44336; color:#fff; text-decoration:none; padding:12px 30px; border-radius:4px; font-weight:bold;">
            Fazer Login Agora
          </a>
        </div>
        <p class="message"><strong>IMPORTANTE:</strong> Nunca compartilhe sua senha com outras pessoas.</p>
      `,
    });

    const info = await transporter.sendMail({
      from: `"Equipe Dengue Tracker" <${getEmailUser()}>`,
      to: email,
      subject: '🔑 Sua Nova Senha - Dengue Tracker',
      text: `Olá, ${name}! Sua senha foi redefinida. Nova senha temporária: ${newPassword}. Acesse ${getFrontendUrl()}/login e altere a senha após o login.`,
      html,
    });

    console.log(`[emailService] new password enviado (messageId=${info.messageId})`);
    return true;
  } catch (error) {
    console.error('[emailService.sendNewPasswordEmail]', error);
    throw new Error('Falha ao enviar email com nova senha');
  }
};

// ============================================================
// VERIFICATION
// ============================================================
const sendVerificationEmail = async (email, name, verificationToken) => {
  try {
    assertEmailConfigured();
    const verificationUrl = `${getBackendUrl()}/api/v1/auth/verify-email/${encodeURIComponent(verificationToken)}`;
    const html = baseTemplate({
      title: 'Verifique seu e-mail',
      name,
      bodyHtml: `
        <p class="message">Confirme seu cadastro no Dengue Tracker clicando no botão abaixo. O link é válido por 24 horas.</p>
        <div style="text-align:center; margin: 30px 0;">
          <a href="${verificationUrl}"
             style="display:inline-block; padding:10px 20px; background-color:#22c55e; color:#fff; text-decoration:none; border-radius:5px; font-weight:bold;">
            Verificar E-mail
          </a>
        </div>
        <p class="message">Se você não criou esta conta, ignore este e-mail.</p>
      `,
    });

    const info = await transporter.sendMail({
      from: `"Equipe Dengue Tracker" <${getEmailUser()}>`,
      to: email,
      subject: '✅ Verifique seu e-mail - Dengue Tracker',
      text: `Olá, ${name}! Verifique seu e-mail acessando: ${verificationUrl} (válido por 24 horas).`,
      html,
    });

    console.log(`[emailService] verification enviado (messageId=${info.messageId})`);
    return true;
  } catch (error) {
    console.error('[emailService.sendVerificationEmail]', error);
    throw new Error('Falha ao enviar email de verificação');
  }
};

module.exports = {
  sendWelcomeEmail,
  sendVerificationEmail,
  sendPasswordResetCode,
  sendNewPasswordEmail,
};

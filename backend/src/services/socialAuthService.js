const axios = require('axios');
const { User } = require('../models');

class SocialAuthError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = 'SocialAuthError';
    this.statusCode = statusCode;
  }
}

const requestProvider = async (provider, url, config) => {
  try {
    const response = await axios.get(url, { ...config, timeout: 10000 });
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if ([400, 401].includes(error.response?.status)) {
        throw new SocialAuthError(`Token ${provider} inválido ou expirado.`, 401);
      }

      throw new SocialAuthError(
        `Não foi possível validar o login com ${provider}. Tente novamente.`,
        502
      );
    }

    throw error;
  }
};

const requireProviderConfig = (provider, values) => {
  if (values.some((value) => !value)) {
    throw new SocialAuthError(
      `Login com ${provider} não está configurado no servidor.`,
      503
    );
  }
};

const verifyGoogleAccessToken = async (accessToken) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  requireProviderConfig('Google', [clientId]);

  const tokenInfo = await requestProvider(
    'Google',
    'https://oauth2.googleapis.com/tokeninfo',
    { params: { access_token: accessToken } }
  );
  const audiences = [tokenInfo.aud, tokenInfo.azp, tokenInfo.issued_to];
  if (
    !audiences.includes(clientId) ||
    !Number.isFinite(Number(tokenInfo.expires_in)) ||
    Number(tokenInfo.expires_in) <= 0
  ) {
    throw new SocialAuthError('Token Google inválido ou expirado.', 401);
  }

  const profile = await requestProvider(
    'Google',
    'https://www.googleapis.com/oauth2/v3/userinfo',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (
    !profile.sub ||
    !profile.email ||
    (profile.email_verified !== true && profile.email_verified !== 'true')
  ) {
    throw new SocialAuthError(
      'A conta Google não forneceu um e-mail verificado.',
      401
    );
  }

  return {
    provider: 'google',
    providerId: String(profile.sub),
    email: profile.email,
    name: profile.name,
  };
};

const verifyFacebookAccessToken = async (accessToken) => {
  const appId = process.env.FACEBOOK_APP_ID;
  const appSecret = process.env.FACEBOOK_APP_SECRET;
  requireProviderConfig('Facebook', [appId, appSecret]);

  const debugResponse = await requestProvider(
    'Facebook',
    'https://graph.facebook.com/debug_token',
    {
      params: {
        input_token: accessToken,
        access_token: `${appId}|${appSecret}`,
      },
    }
  );
  const tokenInfo = debugResponse.data;

  if (
    !tokenInfo?.is_valid ||
    String(tokenInfo.app_id) !== appId ||
    !tokenInfo.user_id
  ) {
    throw new SocialAuthError('Token Facebook inválido ou expirado.', 401);
  }

  const profile = await requestProvider(
    'Facebook',
    'https://graph.facebook.com/me',
    {
      params: {
        fields: 'id,name,email',
        access_token: accessToken,
      },
    }
  );

  if (!profile.id || String(profile.id) !== String(tokenInfo.user_id) || !profile.email) {
    throw new SocialAuthError(
      'A conta Facebook não forneceu um e-mail válido.',
      401
    );
  }

  return {
    provider: 'facebook',
    providerId: String(profile.id),
    email: profile.email,
    name: profile.name,
  };
};

const findOrCreateSocialUser = async ({ provider, providerId, email, name }) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedProviderId = String(providerId || '').trim();
  if (!normalizedEmail || !normalizedProviderId) {
    throw new SocialAuthError(
      `O login com ${provider} não retornou uma identidade válida.`,
      401
    );
  }

  const identityUser = await User.findOne({
    where: { provider, providerId: normalizedProviderId },
  });
  if (identityUser) {
    return identityUser;
  }

  let user = await User.findOne({ where: { email: normalizedEmail } });
  if (!user) {
    try {
      return await User.create({
        name: String(name || normalizedEmail.split('@')[0]).trim().slice(0, 255),
        email: normalizedEmail,
        password: null,
        cpf: null,
        provider,
        providerId: normalizedProviderId,
        verified: true,
      });
    } catch (error) {
      if (error.name !== 'SequelizeUniqueConstraintError') {
        throw error;
      }
      user = await User.findOne({ where: { email: normalizedEmail } });
      if (!user) {
        throw error;
      }
    }
  }

  if (!user.provider) {
    user.provider = provider;
    user.providerId = normalizedProviderId;
    await user.save();
  } else if (
    user.provider === provider &&
    user.providerId &&
    user.providerId !== normalizedProviderId
  ) {
    throw new SocialAuthError(
      'A identidade social não corresponde à conta cadastrada.',
      409
    );
  }

  return user;
};

const authenticateGoogleToken = async (accessToken) => {
  const profile = await verifyGoogleAccessToken(accessToken);
  return findOrCreateSocialUser(profile);
};

const authenticateFacebookToken = async (accessToken) => {
  const profile = await verifyFacebookAccessToken(accessToken);
  return findOrCreateSocialUser(profile);
};

module.exports = {
  SocialAuthError,
  authenticateGoogleToken,
  authenticateFacebookToken,
  findOrCreateSocialUser,
};

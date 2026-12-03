jest.mock('axios', () => ({
  get: jest.fn(),
  isAxiosError: jest.fn((error) => Boolean(error?.isAxiosError)),
}));

jest.mock('../src/models', () => ({
  User: {
    findOne: jest.fn(),
    create: jest.fn(),
  },
}));

const axios = require('axios');
const { User } = require('../src/models');
const {
  SocialAuthError,
  authenticateGoogleToken,
  authenticateFacebookToken,
} = require('../src/services/socialAuthService');

describe('socialAuthService', () => {
  const originalEnv = {
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    FACEBOOK_APP_ID: process.env.FACEBOOK_APP_ID,
    FACEBOOK_APP_SECRET: process.env.FACEBOOK_APP_SECRET,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.GOOGLE_CLIENT_ID = 'google-client-id';
    process.env.FACEBOOK_APP_ID = 'facebook-app-id';
    process.env.FACEBOOK_APP_SECRET = 'facebook-app-secret';
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue({ id: 42 });
  });

  afterAll(() => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  test('verifies the Google access token and creates a passwordless user', async () => {
    axios.get
      .mockResolvedValueOnce({
        data: { aud: 'google-client-id', expires_in: '3600' },
      })
      .mockResolvedValueOnce({
        data: {
          sub: 'google-user-id',
          email: 'social@example.com',
          email_verified: true,
          name: 'Social User',
        },
      });

    await expect(authenticateGoogleToken('valid-google-token')).resolves.toEqual({
      id: 42,
    });
    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'social@example.com',
        password: null,
        cpf: null,
        provider: 'google',
        providerId: 'google-user-id',
        verified: true,
      })
    );
  });

  test('rejects Google tokens issued for a different client', async () => {
    axios.get.mockResolvedValueOnce({
      data: { aud: 'another-client-id', expires_in: '3600' },
    });

    await expect(authenticateGoogleToken('wrong-client-token')).rejects.toBeInstanceOf(
      SocialAuthError
    );
    expect(User.create).not.toHaveBeenCalled();
  });

  test('validates the Facebook app and profile before creating a user', async () => {
    axios.get
      .mockResolvedValueOnce({
        data: {
          data: {
            is_valid: true,
            app_id: 'facebook-app-id',
            user_id: 'facebook-user-id',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          id: 'facebook-user-id',
          email: 'social@example.com',
          name: 'Social User',
        },
      });

    await expect(authenticateFacebookToken('valid-facebook-token')).resolves.toEqual({
      id: 42,
    });
    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'social@example.com',
        password: null,
        cpf: null,
        provider: 'facebook',
        providerId: 'facebook-user-id',
        verified: true,
      })
    );
  });
});

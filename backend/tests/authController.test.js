process.env.JWT_SECRET ||= 'auth-controller-test-secret';

jest.mock('../src/models', () => ({
  User: {
    findOne: jest.fn(),
    scope: jest.fn(),
  },
  sequelize: { transaction: jest.fn() },
  PasswordReset: {
    update: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
  },
}));

jest.mock('../src/services/emailService', () => ({
  sendVerificationEmail: jest.fn(),
  sendPasswordResetCode: jest.fn(),
  sendNewPasswordEmail: jest.fn(),
}));

jest.mock('../src/services/socialAuthService', () => ({
  SocialAuthError: class SocialAuthError extends Error {
    constructor(message, statusCode) {
      super(message);
      this.name = 'SocialAuthError';
      this.statusCode = statusCode;
    }
  },
  authenticateGoogleToken: jest.fn(),
  authenticateFacebookToken: jest.fn(),
}));

const jwt = require('jsonwebtoken');
const { User } = require('../src/models');
const socialAuthService = require('../src/services/socialAuthService');
const authController = require('../src/controllers/authController');

const createResponse = () => {
  const response = {};
  response.status = jest.fn().mockReturnValue(response);
  response.json = jest.fn().mockReturnValue(response);
  return response;
};

const createUser = () => ({
  id: 27,
  matchPassword: jest.fn().mockResolvedValue(true),
  toJSON: jest.fn(() => ({
    id: 27,
    name: 'Test User',
    email: 'test@example.com',
  })),
});

describe('authController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('traditional login keeps its JWT and response contract', async () => {
    const user = createUser();
    const findOne = jest.fn().mockResolvedValue(user);
    User.scope.mockReturnValue({ findOne });
    const response = createResponse();

    await authController.login(
      { body: { email: 'test@example.com', password: 'password' } },
      response
    );

    // Regressão: sem o scope withPassword o defaultScope exclui o hash
    // e o login tradicional sempre falhava.
    expect(User.scope).toHaveBeenCalledWith('withPassword');
    expect(findOne).toHaveBeenCalledWith({
      where: { email: 'test@example.com' },
    });
    expect(response.status).toHaveBeenCalledWith(200);
    const payload = response.json.mock.calls[0][0];
    expect(jwt.verify(payload.token, process.env.JWT_SECRET).id).toBe(user.id);
    expect(payload.data.user).toEqual({
      id: user.id,
      name: 'Test User',
      email: 'test@example.com',
    });
  });

  test('Google login signs the verified account with the application JWT', async () => {
    const user = createUser();
    socialAuthService.authenticateGoogleToken.mockResolvedValue(user);
    const response = createResponse();

    await authController.googleAuth({ body: { token: 'google-access-token' } }, response);

    expect(socialAuthService.authenticateGoogleToken).toHaveBeenCalledWith(
      'google-access-token'
    );
    expect(response.status).toHaveBeenCalledWith(200);
    const payload = response.json.mock.calls[0][0];
    expect(jwt.verify(payload.token, process.env.JWT_SECRET).id).toBe(user.id);
    expect(payload.data.user.password).toBeUndefined();
  });

  test('rejects a missing social token', async () => {
    const response = createResponse();

    await authController.facebookAuth({ body: {} }, response);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(socialAuthService.authenticateFacebookToken).not.toHaveBeenCalled();
  });
});

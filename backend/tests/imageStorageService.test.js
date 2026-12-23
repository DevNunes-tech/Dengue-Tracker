jest.mock('axios', () => ({
  post: jest.fn(),
}));

const crypto = require('crypto');
const axios = require('axios');
const {
  uploadImage,
  deleteImage,
  extractPublicId,
  signParams,
} = require('../src/services/imageStorageService');

describe('imageStorageService (Cloudinary)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CLOUDINARY_CLOUD_NAME = 'dengue-cloud';
    process.env.CLOUDINARY_API_KEY = 'api-key';
    process.env.CLOUDINARY_API_SECRET = 'api-secret';
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test('signs params in alphabetical order with the api secret (SHA-1)', () => {
    const expected = crypto
      .createHash('sha1')
      .update('public_id=dengue-focuses/1/abc&timestamp=123api-secret')
      .digest('hex');
    expect(
      signParams({ timestamp: 123, public_id: 'dengue-focuses/1/abc' }, 'api-secret')
    ).toBe(expected);
  });

  test('uploads a signed image and returns the secure_url', async () => {
    axios.post.mockResolvedValue({
      data: {
        secure_url:
          'https://res.cloudinary.com/dengue-cloud/image/upload/v1/dengue-focuses/7/foto.jpg',
      },
    });

    const url = await uploadImage(
      { mimetype: 'image/jpeg', buffer: Buffer.from('fake-jpeg') },
      7
    );

    expect(url).toContain('res.cloudinary.com/dengue-cloud/image/upload');
    const [endpoint, body] = axios.post.mock.calls[0];
    expect(endpoint).toBe('https://api.cloudinary.com/v1_1/dengue-cloud/image/upload');
    expect(body.get('api_key')).toBe('api-key');
    expect(body.get('public_id')).toMatch(/^dengue-focuses\/7\//);
    expect(body.get('file')).toMatch(/^data:image\/jpeg;base64,/);
    expect(body.get('signature')).toBe(
      signParams(
        { public_id: body.get('public_id'), timestamp: body.get('timestamp') },
        'api-secret'
      )
    );
  });

  test('fails with a clear message when configuration is missing', async () => {
    delete process.env.CLOUDINARY_API_SECRET;
    await expect(
      uploadImage({ mimetype: 'image/png', buffer: Buffer.from('x') }, 1)
    ).rejects.toThrow('Configuração Cloudinary incompleta: CLOUDINARY_API_SECRET');
    expect(axios.post).not.toHaveBeenCalled();
  });

  test('extracts the public_id from a Cloudinary URL', () => {
    expect(
      extractPublicId(
        'https://res.cloudinary.com/dengue-cloud/image/upload/v1712345678/dengue-focuses/7/abc-def.jpg'
      )
    ).toBe('dengue-focuses/7/abc-def');
    expect(extractPublicId('https://bucket.s3.amazonaws.com/dengue-focuses/7/abc.jpg')).toBeNull();
    expect(extractPublicId('not-a-url')).toBeNull();
  });

  test('destroys the image by public_id and ignores non-Cloudinary URLs', async () => {
    axios.post.mockResolvedValue({ data: { result: 'ok' } });

    await deleteImage(
      'https://res.cloudinary.com/dengue-cloud/image/upload/v1/dengue-focuses/7/abc.jpg'
    );
    expect(axios.post).toHaveBeenCalledTimes(1);
    const [endpoint, body] = axios.post.mock.calls[0];
    expect(endpoint).toBe('https://api.cloudinary.com/v1_1/dengue-cloud/image/destroy');
    expect(body.get('public_id')).toBe('dengue-focuses/7/abc');

    await deleteImage('https://bucket.s3.amazonaws.com/dengue-focuses/7/abc.jpg');
    await deleteImage(null);
    expect(axios.post).toHaveBeenCalledTimes(1);
  });
});

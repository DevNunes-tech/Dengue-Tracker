const crypto = require('crypto');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

// ============================================================
// Cloudinary (upload assinado via API REST, sem SDK)
// ============================================================
// As fotos dos focos ficam no Cloudinary (plano gratuito, sem
// cartão). O backend assina cada upload/exclusão com o
// CLOUDINARY_API_SECRET, que nunca sai do servidor.

const REQUIRED_CONFIG = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];

const getConfig = () => {
  const missing = REQUIRED_CONFIG.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Configuração Cloudinary incompleta: ${missing.join(', ')}`);
  }
  return {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  };
};

// Assinatura do Cloudinary: SHA-1 dos parâmetros (exceto file,
// api_key e resource_type) em ordem alfabética, no formato
// chave=valor&chave=valor, concatenados com o api_secret.
const signParams = (params, apiSecret) => {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex');
};

const uploadImage = async (file, focusId) => {
  const { cloudName, apiKey, apiSecret } = getConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `dengue-focuses/${focusId}/${uuidv4()}`;
  const signature = signParams({ public_id: publicId, timestamp }, apiSecret);

  const body = new URLSearchParams({
    file: `data:${file.mimetype};base64,${file.buffer.toString('base64')}`,
    api_key: apiKey,
    timestamp: String(timestamp),
    public_id: publicId,
    signature,
  });

  try {
    const { data } = await axios.post(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      body,
      { timeout: 30000 }
    );
    if (!data?.secure_url) {
      throw new Error('resposta sem secure_url');
    }
    return data.secure_url;
  } catch (error) {
    const detail = error.response?.data?.error?.message || error.message;
    throw new Error(`Erro ao fazer upload da imagem: ${detail}`);
  }
};

// Extrai o public_id de uma URL do Cloudinary:
// https://res.cloudinary.com/<cloud>/image/upload/v123/dengue-focuses/1/abc.jpg
// -> dengue-focuses/1/abc
const extractPublicId = (imageUrl) => {
  try {
    const { pathname } = new URL(imageUrl);
    const match = pathname.match(/\/image\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
};

const deleteImage = async (imageUrl) => {
  if (!imageUrl) return;

  const publicId = extractPublicId(imageUrl);
  if (!publicId) return; // URL antiga (ex.: S3) ou inválida: nada a apagar aqui.

  try {
    const { cloudName, apiKey, apiSecret } = getConfig();
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signParams(
      { public_id: publicId, timestamp },
      apiSecret
    );
    const body = new URLSearchParams({
      public_id: publicId,
      api_key: apiKey,
      timestamp: String(timestamp),
      signature,
    });
    await axios.post(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`,
      body,
      { timeout: 30000 }
    );
  } catch (error) {
    // TODO(ops): considerar retry ou fila de dead-letter.
    console.error('[deleteImage]', error.response?.data?.error?.message || error.message);
  }
};

module.exports = { uploadImage, deleteImage, extractPublicId, signParams };

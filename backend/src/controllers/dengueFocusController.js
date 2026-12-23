const AWS = require('aws-sdk');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { Op } = require('sequelize');
const { DengueFocus, User } = require('../models');
const { RISK_LEVELS } = require('../models/DengueFocus');

// ============================================================
// S3
// ============================================================

const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
});

const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

// ============================================================
// MULTER
// ============================================================

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIMES.includes(file.mimetype)) {
      return cb(
        new Error('Apenas JPG, PNG, WEBP ou GIF são permitidos'),
        false
      );
    }
    cb(null, true);
  },
});

// ============================================================
// HELPERS S3
// ============================================================

const uploadImageToS3 = async (file, focusId) => {
  const ext = MIME_TO_EXT[file.mimetype];
  if (!ext) {
    throw new Error('Tipo de imagem não permitido');
  }
  const requiredS3Config = ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_REGION', 'AWS_S3_BUCKET_NAME'];
  const missingS3Config = requiredS3Config.filter((key) => !process.env[key]);
  if (missingS3Config.length) {
    throw new Error(`Configuração S3 incompleta: ${missingS3Config.join(', ')}`);
  }

  const fileName = `dengue-focuses/${focusId}/${uuidv4()}.${ext}`;

  try {
    const result = await s3
      .upload({
        Bucket: process.env.AWS_S3_BUCKET_NAME,
        Key: fileName,
        Body: file.buffer,
        ContentType: file.mimetype,
        CacheControl: 'public, max-age=31536000, immutable',
      })
      .promise();
    return result.Location;
  } catch (error) {
    throw new Error(`Erro ao fazer upload da imagem: ${error.message}`);
  }
};

const deleteImageFromS3 = async (imageUrl) => {
  if (!imageUrl) return;

  try {
    const url = new URL(imageUrl);
    const key = decodeURIComponent(url.pathname.replace(/^\//, ''));
    if (!key) return;

    await s3
      .deleteObject({
        Bucket: process.env.AWS_S3_BUCKET_NAME,
        Key: key,
      })
      .promise();
  } catch (error) {
    // TODO(ops): considerar retry ou fila de dead-letter.
    // TODO(ops): cron de limpeza de imagens órfãs (node-cron já instalado).
    console.error('[deleteImageFromS3]', error);
  }
};

// ============================================================
// HELPERS DE RESPOSTA
// ============================================================

const paginate = (query) => {
  const pageNum = Math.max(1, parseInt(query.page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  return { page: pageNum, limit: limitNum, offset: (pageNum - 1) * limitNum };
};

const USER_ATTRIBUTES = ['id', 'name', 'email'];

const includeUser = () => ({
  model: User,
  as: 'user',
  attributes: USER_ATTRIBUTES,
});

// ============================================================
// CREATE
// ============================================================

exports.createDengueFocus = async (req, res) => {
  try {
    const { description, latitude, longitude, address, neighborhood, riskLevel } = req.body;

    const dengueFocus = await DengueFocus.create({
      description,
      latitude,
      longitude,
      address,
      neighborhood,
      riskLevel,
      userId: req.user.id,
    });

    if (req.file) {
      try {
        const imageUrl = await uploadImageToS3(req.file, dengueFocus.id);
        await dengueFocus.update({ photoUrl: imageUrl });
      } catch (uploadError) {
        // Rollback manual: se o S3 falhou, remove o foco recém-criado.
        await dengueFocus.destroy();
        throw uploadError;
      }
    }

    const createdFocus = await DengueFocus.findByPk(dengueFocus.id, {
      include: [includeUser()],
    });

    return res.status(201).json({
      status: 'success',
      message: 'Foco de dengue registrado com sucesso',
      data: createdFocus,
    });
  } catch (error) {
    console.error('[dengueFocusController.createDengueFocus]', error);
    return res.status(400).json({
      status: 'error',
      message: 'Não foi possível registrar o foco. Verifique os dados enviados.',
    });
  }
};

// ============================================================
// READ — listagem
// ============================================================

exports.getAllDengueFocuses = async (req, res) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const { status, riskLevel, userId } = req.query;

    const whereClause = {};
    if (status) whereClause.status = status;
    if (riskLevel) whereClause.riskLevel = riskLevel;
    // TODO(produto): filtrar por userId é feature pública? Se não, remover.
    if (userId) whereClause.userId = userId;

    const { count, rows } = await DengueFocus.findAndCountAll({
      where: whereClause,
      include: [includeUser()],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return res.status(200).json({
      status: 'success',
      results: rows.length,
      totalCount: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      data: rows,
    });
  } catch (error) {
    console.error('[dengueFocusController.getAllDengueFocuses]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

exports.getDengueFocus = async (req, res) => {
  try {
    const dengueFocus = await DengueFocus.findByPk(req.params.id, {
      include: [includeUser()],
    });

    if (!dengueFocus) {
      return res.status(404).json({
        status: 'error',
        message: 'Foco de dengue não encontrado',
      });
    }

    return res.status(200).json({ status: 'success', data: dengueFocus });
  } catch (error) {
    console.error('[dengueFocusController.getDengueFocus]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

// ============================================================
// UPDATE
// ============================================================

exports.updateDengueFocus = async (req, res) => {
  try {
    const dengueFocus = await DengueFocus.findByPk(req.params.id);

    if (!dengueFocus) {
      return res.status(404).json({
        status: 'error',
        message: 'Foco de dengue não encontrado',
      });
    }

    if (dengueFocus.userId !== req.user.id) {
      return res.status(403).json({
        status: 'error',
        message: 'Você só pode atualizar seus próprios registros',
      });
    }

    // Whitelist: só estes campos são atualizáveis por esta rota.
    const { description, latitude, longitude, address, neighborhood } = req.body;
    const updateData = { description, latitude, longitude, address, neighborhood };
    Object.keys(updateData).forEach(
      (k) => updateData[k] === undefined && delete updateData[k]
    );

    let oldImageUrl = null;
    let newImageUrl = null;
    if (req.file) {
      oldImageUrl = dengueFocus.photoUrl;
      newImageUrl = await uploadImageToS3(req.file, dengueFocus.id);
      updateData.photoUrl = newImageUrl;
    }

    try {
      await dengueFocus.update(updateData);
    } catch (updateError) {
      // Banco não gravou: a foto nova vira órfã, remove do S3.
      if (newImageUrl) await deleteImageFromS3(newImageUrl);
      throw updateError;
    }

    // Só apaga a foto antiga depois que o banco aponta pra nova.
    if (oldImageUrl && oldImageUrl !== newImageUrl) {
      await deleteImageFromS3(oldImageUrl);
    }

    const updatedFocus = await DengueFocus.findByPk(dengueFocus.id, {
      include: [includeUser()],
    });

    return res.status(200).json({
      status: 'success',
      message: 'Foco de dengue atualizado com sucesso',
      data: updatedFocus,
    });
  } catch (error) {
    console.error('[dengueFocusController.updateDengueFocus]', error);
    return res.status(400).json({
      status: 'error',
      message: 'Não foi possível atualizar o foco. Verifique os dados enviados.',
    });
  }
};

exports.markAsResolved = async (req, res) => {
  try {
    const dengueFocus = await DengueFocus.findByPk(req.params.id);

    if (!dengueFocus) {
      return res.status(404).json({
        status: 'error',
        message: 'Foco de dengue não encontrado',
      });
    }

    if (dengueFocus.userId !== req.user.id) {
      return res.status(403).json({
        status: 'error',
        message: 'Você só pode marcar como resolvido seus próprios registros',
      });
    }

    await dengueFocus.markAsResolved();

    const updatedFocus = await DengueFocus.findByPk(dengueFocus.id, {
      include: [includeUser()],
    });

    return res.status(200).json({
      status: 'success',
      message: 'Foco marcado como resolvido',
      data: updatedFocus,
    });
  } catch (error) {
    console.error('[dengueFocusController.markAsResolved]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

exports.updateRiskLevel = async (req, res) => {
  try {
    const { riskLevel } = req.body;

    if (!riskLevel) {
      return res.status(400).json({
        status: 'error',
        message: 'Nível de risco é obrigatório',
      });
    }

    const dengueFocus = await DengueFocus.findByPk(req.params.id);

    if (!dengueFocus) {
      return res.status(404).json({
        status: 'error',
        message: 'Foco de dengue não encontrado',
      });
    }

    if (dengueFocus.userId !== req.user.id) {
      return res.status(403).json({
        status: 'error',
        message: 'Você só pode atualizar o nível de risco dos seus próprios registros',
      });
    }

    await dengueFocus.updateRiskLevel(riskLevel);

    const updatedFocus = await DengueFocus.findByPk(dengueFocus.id, {
      include: [includeUser()],
    });

    return res.status(200).json({
      status: 'success',
      message: 'Nível de risco atualizado com sucesso',
      data: updatedFocus,
    });
  } catch (error) {
    console.error('[dengueFocusController.updateRiskLevel]', error);
    return res.status(400).json({
      status: 'error',
      message: 'Não foi possível atualizar o nível de risco.',
    });
  }
};

// ============================================================
// DELETE
// ============================================================

exports.deleteDengueFocus = async (req, res) => {
  try {
    const dengueFocus = await DengueFocus.findByPk(req.params.id);

    if (!dengueFocus) {
      return res.status(404).json({
        status: 'error',
        message: 'Foco de dengue não encontrado',
      });
    }

    if (dengueFocus.userId !== req.user.id) {
      return res.status(403).json({
        status: 'error',
        message: 'Você só pode excluir seus próprios registros',
      });
    }

    if (dengueFocus.photoUrl) {
      await deleteImageFromS3(dengueFocus.photoUrl);
    }

    await dengueFocus.destroy();

    return res.status(204).send();
  } catch (error) {
    console.error('[dengueFocusController.deleteDengueFocus]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

// ============================================================
// READ — meus focos
// ============================================================

exports.getMyDengueFocuses = async (req, res) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const { status, riskLevel } = req.query;

    const whereClause = { userId: req.user.id };
    if (status) whereClause.status = status;
    if (riskLevel) whereClause.riskLevel = riskLevel;

    const { count, rows } = await DengueFocus.findAndCountAll({
      where: whereClause,
      include: [includeUser()],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return res.status(200).json({
      status: 'success',
      results: rows.length,
      totalCount: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      data: rows,
    });
  } catch (error) {
    console.error('[dengueFocusController.getMyDengueFocuses]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

// ============================================================
// READ — nearby
// ============================================================

exports.getNearbyFocuses = async (req, res) => {
  try {
    const lat = parseFloat(req.query.latitude);
    const lng = parseFloat(req.query.longitude);
    const radiusKm = parseFloat(req.query.radius) || 5;

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({
        status: 'error',
        message: 'Latitude e longitude são obrigatórias e devem ser numéricas',
      });
    }

    // Bounding box em SQL evita carregar a tabela toda em memória.
    // TODO(db): trocar por PostGIS + ST_DWithin em produção (índice espacial).
    const latDelta = radiusKm / 111;
    const lngDelta = radiusKm / (111 * Math.cos((lat * Math.PI) / 180) || 1);

    const candidates = await DengueFocus.findAll({
      where: {
        latitude: { [Op.between]: [lat - latDelta, lat + latDelta] },
        longitude: { [Op.between]: [lng - lngDelta, lng + lngDelta] },
      },
      include: [{ model: User, as: 'user', attributes: ['id', 'name'] }],
      order: [['createdAt', 'DESC']],
    });

    const focusesWithDistance = candidates
      .map((focus) => {
        const distance = focus.getDistance(lat, lng);
        return { focus, distance };
      })
      .filter(({ distance }) => distance <= radiusKm)
      .map(({ focus, distance }) => ({
        ...focus.toJSON(),
        distance: Math.round(distance * 100) / 100,
      }))
      .sort((a, b) => a.distance - b.distance);

    return res.status(200).json({
      status: 'success',
      results: focusesWithDistance.length,
      data: focusesWithDistance,
    });
  } catch (error) {
    console.error('[dengueFocusController.getNearbyFocuses]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

// ============================================================
// READ — statistics
// ============================================================

exports.getStatistics = async (req, res) => {
  try {
    const stats = await DengueFocus.getStatsByRisk();

    const processedStats = stats.reduce((acc, stat) => {
      const { riskLevel, status } = stat;
      const count = parseInt(stat.dataValues?.count ?? stat.count, 10);

      if (!acc[riskLevel]) {
        acc[riskLevel] = { total: 0, monitorando: 0, resolvido: 0 };
      }
      acc[riskLevel][status] = count;
      acc[riskLevel].total += count;
      return acc;
    }, {});

    const [totalFocuses, activeFocuses, resolvedFocuses] = await Promise.all([
      DengueFocus.count(),
      DengueFocus.count({ where: { status: 'monitorando' } }),
      DengueFocus.count({ where: { status: 'resolvido' } }),
    ]);

    for (const level of RISK_LEVELS) {
      if (!processedStats[level]) {
        processedStats[level] = { total: 0, monitorando: 0, resolvido: 0 };
      }
    }

    return res.status(200).json({
      status: 'success',
      data: {
        summary: {
          total: totalFocuses,
          active: activeFocuses,
          resolved: resolvedFocuses,
        },
        byRiskLevel: processedStats,
      },
    });
  } catch (error) {
    console.error('[dengueFocusController.getStatistics]', error);
    return res.status(500).json({
      status: 'error',
      message: 'Erro interno. Tente novamente mais tarde',
    });
  }
};

// ============================================================
// MULTER EXPORT
// ============================================================

exports.uploadPhoto = upload.single('photo');

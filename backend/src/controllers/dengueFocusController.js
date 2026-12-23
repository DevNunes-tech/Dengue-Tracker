const multer = require('multer');
const { Op } = require('sequelize');
const { DengueFocus, User } = require('../models');
const { RISK_LEVELS } = require('../models/DengueFocus');
const { uploadImage, deleteImage } = require('../services/imageStorageService');

const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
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
        const imageUrl = await uploadImage(req.file, dengueFocus.id);
        await dengueFocus.update({ photoUrl: imageUrl });
      } catch (uploadError) {
        // Rollback manual: se o upload falhou, remove o foco recém-criado.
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
      newImageUrl = await uploadImage(req.file, dengueFocus.id);
      updateData.photoUrl = newImageUrl;
    }

    try {
      await dengueFocus.update(updateData);
    } catch (updateError) {
      // Banco não gravou: a foto nova vira órfã, remove do Cloudinary.
      if (newImageUrl) await deleteImage(newImageUrl);
      throw updateError;
    }

    // Só apaga a foto antiga depois que o banco aponta pra nova.
    if (oldImageUrl && oldImageUrl !== newImageUrl) {
      await deleteImage(oldImageUrl);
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
      await deleteImage(dengueFocus.photoUrl);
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

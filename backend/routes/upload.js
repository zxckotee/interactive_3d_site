const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const { v4: uuidv4 } = require('uuid');
const converter = require('../services/converter');

const router = express.Router();

// Конфигурация multer для загрузки файлов
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, '..', '..', 'uploads', 'raw');
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    // Генерируем уникальное имя файла с сохранением оригинального расширения
    const uniqueId = uuidv4();
    const fileExtension = path.extname(file.originalname).toLowerCase();
    const fileName = `${uniqueId}${fileExtension}`;
    
    // Сохраняем информацию для дальнейшего использования
    req.fileId = uniqueId;
    req.originalName = file.originalname;
    
    cb(null, fileName);
  }
});

// Фильтр файлов - разрешаем только .max файлы
const fileFilter = (req, file, cb) => {
  const allowedExtensions = ['.max'];
  const fileExtension = path.extname(file.originalname).toLowerCase();
  
  if (allowedExtensions.includes(fileExtension)) {
    cb(null, true);
  } else {
    cb(new Error(`Недопустимое расширение файла. Разрешены только: ${allowedExtensions.join(', ')}`), false);
  }
};

// Настройка multer
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100 МБ максимум
    files: 1 // Одновременно только один файл
  }
});

/**
 * POST /api/upload
 * Загрузка .max файла и запуск конвертации в .fbx
 */
router.post('/upload', upload.single('model'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Файл не был загружен'
      });
    }

    const modelId = req.fileId;
    const originalName = req.originalName;
    const uploadedFilePath = req.file.path;
    const convertedDir = path.join(__dirname, '..', '..', 'uploads', 'converted');
    
    console.log(`📁 Файл загружен: ${originalName} (ID: ${modelId})`);
    
    // Создаем запись о модели
    const modelInfo = {
      id: modelId,
      originalName: originalName,
      uploadedAt: new Date().toISOString(),
      status: 'uploading',
      originalPath: uploadedFilePath,
      originalSize: req.file.size
    };

    // Отправляем подтверждение загрузки
    res.status(200).json({
      success: true,
      message: 'Файл успешно загружен, начинаем конвертацию',
      modelId: modelId,
      originalName: originalName,
      fileSize: req.file.size
    });

    // Запускаем конвертацию асинхронно
    try {
      console.log(`🔄 Начинаем конвертацию: ${modelId}`);
      
      // Уведомляем клиентов о начале конвертации
      if (global.socketIo) {
        global.socketIo.emit('upload-completed', {
          modelId,
          originalName,
          fileSize: req.file.size
        });
      }

      const conversionResult = await converter.convertToFbx(
        uploadedFilePath,
        convertedDir,
        modelId,
        global.socketIo
      );

      if (conversionResult.success) {
        console.log(`✅ Конвертация завершена успешно: ${modelId}`);
        
        // Сохраняем информацию о сконвертированной модели
        const modelsInfoPath = path.join(__dirname, '..', '..', 'uploads', 'models.json');
        let modelsData = [];
        
        // Загружаем существующие данные
        if (await fs.pathExists(modelsInfoPath)) {
          try {
            const existingData = await fs.readJson(modelsInfoPath);
            if (Array.isArray(existingData)) {
              modelsData = existingData;
            }
          } catch (error) {
            console.warn('⚠️ Не удалось загрузить существующие данные моделей:', error.message);
          }
        }

        // Добавляем новую модель
        const modelRecord = {
          id: modelId,
          originalName: originalName,
          uploadedAt: modelInfo.uploadedAt,
          status: 'converted',
          originalPath: uploadedFilePath,
          convertedPath: `/uploads/converted/${modelId}.fbx`,
          originalSize: req.file.size,
          convertedSize: conversionResult.fileSize,
          isDemo: conversionResult.isDemo || false
        };

        modelsData.push(modelRecord);

        // Сохраняем обновленные данные
        await fs.writeJson(modelsInfoPath, modelsData, { spaces: 2 });
        
        console.log(`💾 Информация о модели сохранена: ${modelId}`);

      } else {
        console.error(`❌ Ошибка конвертации: ${modelId}`);
      }

    } catch (conversionError) {
      console.error(`❌ Ошибка процесса конвертации: ${conversionError.message}`);
      
      if (global.socketIo) {
        global.socketIo.emit('conversion-failed', {
          modelId,
          error: conversionError.message
        });
      }
    }

  } catch (error) {
    console.error('❌ Ошибка обработки загрузки:', error);
    
    res.status(500).json({
      success: false,
      message: 'Ошибка при загрузке файла',
      error: error.message
    });
  }
});

/**
 * GET /api/upload/status/:modelId
 * Получить статус конвертации конкретной модели
 */
router.get('/upload/status/:modelId', async (req, res) => {
  try {
    const { modelId } = req.params;
    const modelsInfoPath = path.join(__dirname, '..', '..', 'uploads', 'models.json');
    
    if (await fs.pathExists(modelsInfoPath)) {
      const modelsData = await fs.readJson(modelsInfoPath);
      const model = modelsData.find(m => m.id === modelId);
      
      if (model) {
        res.json({
          success: true,
          model
        });
      } else {
        res.status(404).json({
          success: false,
          message: 'Модель не найдена'
        });
      }
    } else {
      res.status(404).json({
        success: false,
        message: 'Модель не найдена'
      });
    }
  } catch (error) {
    console.error('❌ Ошибка получения статуса:', error);
    res.status(500).json({
      success: false,
      message: 'Ошибка получения статуса',
      error: error.message
    });
  }
});

/**
 * GET /api/conversion/status
 * Получить информацию о текущих конвертациях
 */
router.get('/conversion/status', (req, res) => {
  try {
    const status = converter.getConversionStatus();
    res.json({
      success: true,
      ...status
    });
  } catch (error) {
    console.error('❌ Ошибка получения статуса конвертации:', error);
    res.status(500).json({
      success: false,
      message: 'Ошибка получения статуса конвертации',
      error: error.message
    });
  }
});

// Обработка ошибок multer
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'Файл слишком большой. Максимальный размер: 100 МБ'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        message: 'Можно загружать только один файл за раз'
      });
    }
  }
  
  if (error.message.includes('Недопустимое расширение файла')) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  next(error);
});

module.exports = router;
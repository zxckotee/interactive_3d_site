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

// Фильтр файлов - поддерживаемые форматы Autodesk FBX Converter
const fileFilter = (req, file, cb) => {
  const allowedExtensions = [
    '.max',   // ✅ 3ds Max (через FBX Converter) - ОСНОВНОЙ!
    '.3ds',   // ✅ 3D Studio (старый формат)
    '.fbx',   // ✅ Autodesk FBX
    '.obj',   // ✅ Wavefront OBJ
    '.dae'    // ✅ COLLADA
  ];
  const fileExtension = path.extname(file.originalname).toLowerCase();
  
  console.log('📁 Загружаемый файл:', file.originalname, 'Расширение:', fileExtension);
  
  if (allowedExtensions.includes(fileExtension)) {
    if (fileExtension === '.max') {
      console.log('✅ .MAX файл - будет конвертирован через Autodesk FBX Converter');
    }
    cb(null, true);
  } else {
    console.error('❌ Недопустимое расширение:', fileExtension);
    cb(new Error(`Поддерживаются форматы: ${allowedExtensions.join(', ')}\n🔧 Для .MAX файлов требуется Autodesk FBX Converter`), false);
  }
};

// Настройка multer
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024, // 2 GB максимум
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

    // Запускаем конвертацию асинхронно в фоновом режиме
    console.log(`🚀 Запускаем фоновую конвертацию для ${modelId}`);
    
    (async () => {
      try {
        console.log(`🔄 Начинаем конвертацию: ${modelId}`);
        
        // Обновляем статус модели на "converting"
        await updateModelStatus(modelId, originalName, uploadedFilePath, req.file.size, 'converting');
        console.log(`📝 Статус обновлен на 'converting': ${modelId}`);
        
        console.log(`🔧 Вызываем Blender конвертер...`);
        const conversionResult = await converter.convertModel(
          uploadedFilePath,
          convertedDir,
          modelId,
          function(modelId, status, message) {
            console.log(`📡 Статус конвертации ${modelId}: ${status} - ${message}`);
            updateModelStatus(modelId, originalName, uploadedFilePath, req.file.size, status, null, message)
              .catch(err => console.error('Ошибка обновления статуса:', err));
          }
        );

        console.log(`🎯 Результат конвертации для ${modelId}:`, conversionResult);

        if (conversionResult.success) {
          console.log(`✅ Конвертация завершена успешно: ${modelId}`);
          
          // Обновляем статус на "converted"
          await updateModelStatus(modelId, originalName, uploadedFilePath, req.file.size, 'converted', conversionResult);
          console.log(`📝 Статус обновлен на 'converted': ${modelId}`);
          
        } else {
          console.error(`❌ Ошибка конвертации: ${modelId}`);
          await updateModelStatus(modelId, originalName, uploadedFilePath, req.file.size, 'error');
        }

      } catch (conversionError) {
        console.error(`❌ Ошибка процесса конвертации: ${conversionError.message}`);
        console.error(`❌ Stack trace:`, conversionError.stack);
        
        // Обновляем статус на "error"
        await updateModelStatus(modelId, originalName, uploadedFilePath, req.file.size, 'error', null, conversionError.message);
      }
    })().catch(error => {
      console.error(`💥 Критическая ошибка в фоновой конвертации:`, error);
    });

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
        message: 'Файл слишком большой. Максимальный размер: 2 GB'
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

// Функция для обновления статуса модели
async function updateModelStatus(modelId, originalName, originalPath, originalSize, status, conversionResult = null, error = null) {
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

  // Ищем существующую запись или создаем новую
  let modelIndex = modelsData.findIndex(m => m.id === modelId);
  
  const modelRecord = {
    id: modelId,
    originalName: originalName,
    uploadedAt: new Date().toISOString(),
    status: status,
    originalPath: originalPath,
    originalSize: originalSize
  };

  if (status === 'converted' && conversionResult) {
    modelRecord.convertedPath = `/uploads/converted/${modelId}.fbx`;
    modelRecord.convertedSize = conversionResult.fileSize;
    modelRecord.isDemo = conversionResult.isDemo || false;
  }

  if (status === 'error' && error) {
    modelRecord.error = error;
  }

  if (modelIndex !== -1) {
    // Обновляем существующую запись
    modelsData[modelIndex] = { ...modelsData[modelIndex], ...modelRecord };
  } else {
    // Добавляем новую запись
    modelsData.push(modelRecord);
  }

  // Сохраняем обновленные данные
  await fs.writeJson(modelsInfoPath, modelsData, { spaces: 2 });
  
  console.log(`💾 Статус модели обновлен: ${modelId} -> ${status}`);
}

module.exports = router;
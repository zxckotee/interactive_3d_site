const express = require('express');
const path = require('path');
const fs = require('fs-extra');

const router = express.Router();

/**
 * GET /api/models
 * Получить список всех загруженных и сконвертированных моделей
 */
/**
 * GET /api/health
 * Проверка работоспособности сервера
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Сервер работает',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

/**
 * GET /api/models
 * Получить список всех загруженных и сконвертированных моделей
 */
router.get('/models', async (req, res) => {
  try {
    const modelsInfoPath = path.join(__dirname, '..', '..', 'uploads', 'models.json');
    
    if (await fs.pathExists(modelsInfoPath)) {
      const modelsData = await fs.readJson(modelsInfoPath);
      
      // Возвращаем все модели с их статусами
      const processedModels = [];
      
      for (const model of modelsData) {
        let modelInfo = {
          id: model.id,
          name: model.originalName || `model_${model.id}`,
          originalName: model.originalName,
          status: model.status,
          createdAt: model.uploadedAt,
          size: model.originalSize || 0
        };

        // Добавляем дополнительную информацию для сконвертированных моделей
        if (model.status === 'converted') {
          const convertedPath = path.join(__dirname, '..', '..', 'uploads', 'converted', `${model.id}.fbx`);
          if (await fs.pathExists(convertedPath)) {
            const stats = await fs.stat(convertedPath);
            modelInfo.convertedName = `${model.id}.fbx`;
            modelInfo.convertedSize = stats.size;
            modelInfo.lastModified = stats.mtime.toISOString();
          } else {
            // Файл не существует, помечаем как ошибку
            modelInfo.status = 'error';
          }
        }

        processedModels.push(modelInfo);
      }
      
      res.json({
        success: true,
        data: processedModels,
        count: processedModels.length
      });
      
    } else {
      res.json({
        success: true,
        data: [],
        count: 0,
        message: 'Пока нет загруженных моделей'
      });
    }
    
  } catch (error) {
    console.error('❌ Ошибка получения списка моделей:', error);
    res.status(500).json({
      success: false,
      message: 'Ошибка получения списка моделей',
      error: error.message
    });
  }
});

/**
 * GET /api/models/:modelId
 * Получить детальную информацию о конкретной модели
 */
router.get('/models/:modelId', async (req, res) => {
  try {
    const { modelId } = req.params;
    const modelsInfoPath = path.join(__dirname, '..', '..', 'uploads', 'models.json');
    
    if (await fs.pathExists(modelsInfoPath)) {
      const modelsData = await fs.readJson(modelsInfoPath);
      const model = modelsData.find(m => m.id === modelId);
      
      if (model && model.status === 'converted') {
        const fullPath = path.join(__dirname, '..', '..', 'uploads', 'converted', `${model.id}.fbx`);
        
        if (await fs.pathExists(fullPath)) {
          const stats = await fs.stat(fullPath);
          
          const modelDetails = {
            id: model.id,
            originalName: model.originalName,
            uploadedAt: model.uploadedAt,
            convertedPath: model.convertedPath,
            originalSize: model.originalSize,
            convertedSize: model.convertedSize || stats.size,
            isDemo: model.isDemo || false,
            lastModified: stats.mtime.toISOString(),
            fileExists: true
          };
          
          res.json({
            success: true,
            model: modelDetails
          });
        } else {
          res.status(404).json({
            success: false,
            message: 'Файл модели не найден'
          });
        }
      } else {
        res.status(404).json({
          success: false,
          message: 'Модель не найдена или не сконвертирована'
        });
      }
    } else {
      res.status(404).json({
        success: false,
        message: 'Модель не найдена'
      });
    }
    
  } catch (error) {
    console.error('❌ Ошибка получения модели:', error);
    res.status(500).json({
      success: false,
      message: 'Ошибка получения модели',
      error: error.message
    });
  }
});

/**
 * DELETE /api/models/:modelId
 * Удалить модель (как исходный, так и сконвертированный файл)
 */
router.delete('/models/:modelId', async (req, res) => {
  try {
    const { modelId } = req.params;
    const modelsInfoPath = path.join(__dirname, '..', '..', 'uploads', 'models.json');
    
    if (await fs.pathExists(modelsInfoPath)) {
      const modelsData = await fs.readJson(modelsInfoPath);
      const modelIndex = modelsData.findIndex(m => m.id === modelId);
      
      if (modelIndex !== -1) {
        const model = modelsData[modelIndex];
        
        // Удаляем файлы
        const originalPath = model.originalPath;
        const convertedPath = path.join(__dirname, '..', '..', 'uploads', 'converted', `${model.id}.fbx`);
        
        try {
          if (await fs.pathExists(originalPath)) {
            await fs.remove(originalPath);
            console.log(`🗑️ Удален исходный файл: ${originalPath}`);
          }
          
          if (await fs.pathExists(convertedPath)) {
            await fs.remove(convertedPath);
            console.log(`🗑️ Удален сконвертированный файл: ${convertedPath}`);
          }
        } catch (fileError) {
          console.warn('⚠️ Ошибка удаления файлов:', fileError.message);
        }
        
        // Удаляем запись из базы данных
        modelsData.splice(modelIndex, 1);
        await fs.writeJson(modelsInfoPath, modelsData, { spaces: 2 });
        
        console.log(`✅ Модель удалена: ${modelId}`);
        
        res.json({
          success: true,
          message: 'Модель успешно удалена',
          modelId: modelId
        });
        
        // Уведомляем клиентов об удалении
        if (global.socketIo) {
          global.socketIo.emit('model-deleted', { modelId });
        }
        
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
    console.error('❌ Ошибка удаления модели:', error);
    res.status(500).json({
      success: false,
      message: 'Ошибка удаления модели',
      error: error.message
    });
  }
});

/**
 * GET /api/stats
 * Получить общую статистику по моделям
 */
router.get('/stats', async (req, res) => {
  try {
    const modelsInfoPath = path.join(__dirname, '..', '..', 'uploads', 'models.json');
    
    if (await fs.pathExists(modelsInfoPath)) {
      const modelsData = await fs.readJson(modelsInfoPath);
      
      const stats = {
        totalModels: modelsData.length,
        convertedModels: modelsData.filter(m => m.status === 'converted').length,
        processingModels: modelsData.filter(m => m.status !== 'converted').length,
        totalOriginalSize: modelsData.reduce((sum, m) => sum + (m.originalSize || 0), 0),
        totalConvertedSize: modelsData.reduce((sum, m) => sum + (m.convertedSize || 0), 0),
        demoModels: modelsData.filter(m => m.isDemo).length
      };
      
      res.json({
        success: true,
        stats
      });
    } else {
      res.json({
        success: true,
        stats: {
          totalModels: 0,
          convertedModels: 0,
          processingModels: 0,
          totalOriginalSize: 0,
          totalConvertedSize: 0,
          demoModels: 0
        }
      });
    }
    
  } catch (error) {
    console.error('❌ Ошибка получения статистики:', error);
    res.status(500).json({
      success: false,
      message: 'Ошибка получения статистики',
      error: error.message
    });
  }
});

module.exports = router;
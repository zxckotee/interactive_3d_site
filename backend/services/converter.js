const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs-extra');
const { v4: uuidv4 } = require('uuid');

class ModelConverter {
  constructor() {
    // Путь к FBX Converter (может потребовать настройки в зависимости от установки)
    this.fbxConverterPath = 'FBXConverter';
    this.isConverting = new Set();
  }

  /**
   * Проверяет, доступен ли FBX Converter
   */
  async checkConverterAvailability() {
    return new Promise((resolve) => {
      const testProcess = spawn(this.fbxConverterPath, ['--version'], { stdio: 'pipe' });
      
      testProcess.on('error', () => {
        resolve(false);
      });
      
      testProcess.on('close', (code) => {
        resolve(code === 0);
      });
      
      setTimeout(() => {
        testProcess.kill();
        resolve(false);
      }, 5000);
    });
  }

  /**
   * Конвертирует .max файл в .fbx
   * @param {string} inputPath - Путь к исходному .max файлу
   * @param {string} outputDir - Директория для сохранения результата
   * @param {string} modelId - Уникальный идентификатор модели
   * @param {object} socketIo - Socket.IO экземпляр для отправки уведомлений
   */
  async convertToFbx(inputPath, outputDir, modelId, socketIo = null) {
    if (this.isConverting.has(modelId)) {
      throw new Error('Конверсия уже выполняется для этой модели');
    }

    this.isConverting.add(modelId);

    try {
      // Проверяем доступность конвертера
      const isAvailable = await this.checkConverterAvailability();
      if (!isAvailable) {
        // Если FBX Converter недоступен, имитируем конвертацию
        console.log('⚠️ FBX Converter недоступен, имитируем конвертацию...');
        return await this.simulateConversion(inputPath, outputDir, modelId, socketIo);
      }

      const outputPath = path.join(outputDir, `${modelId}.fbx`);
      
      if (socketIo) {
        socketIo.emit('conversion-started', { modelId, stage: 'Начало конвертации' });
      }

      return new Promise((resolve, reject) => {
        const args = [
          inputPath,
          outputPath
        ];

        const converterProcess = spawn(this.fbxConverterPath, args);
        
        let stdout = '';
        let stderr = '';

        converterProcess.stdout.on('data', (data) => {
          stdout += data.toString();
          if (socketIo) {
            socketIo.emit('conversion-progress', {
              modelId,
              stage: 'Обработка файла...',
              output: data.toString()
            });
          }
        });

        converterProcess.stderr.on('data', (data) => {
          stderr += data.toString();
          console.log('Converter stderr:', data.toString());
        });

        converterProcess.on('close', async (code) => {
          if (code === 0) {
            try {
              // Проверяем, что файл действительно создан
              const exists = await fs.pathExists(outputPath);
              if (!exists) {
                throw new Error('Файл конвертации не был создан');
              }

              const stats = await fs.stat(outputPath);
              
              if (socketIo) {
                socketIo.emit('conversion-completed', {
                  modelId,
                  outputPath: `/uploads/converted/${modelId}.fbx`,
                  fileSize: stats.size
                });
              }

              resolve({
                success: true,
                outputPath,
                fileSize: stats.size,
                stdout,
                stderr
              });
            } catch (error) {
              reject(new Error(`Ошибка после конвертации: ${error.message}`));
            }
          } else {
            const errorMsg = `Конвертация завершилась с ошибкой (код ${code}): ${stderr}`;
            
            if (socketIo) {
              socketIo.emit('conversion-failed', { modelId, error: errorMsg });
            }
            
            reject(new Error(errorMsg));
          }
        });

        converterProcess.on('error', (error) => {
          const errorMsg = `Ошибка запуска конвертера: ${error.message}`;
          
          if (socketIo) {
            socketIo.emit('conversion-failed', { modelId, error: errorMsg });
          }
          
          reject(new Error(errorMsg));
        });
      });

    } finally {
      this.isConverting.delete(modelId);
    }
  }

  /**
   * Имитирует конвертацию для демо-целей когда FBX Converter недоступен
   */
  async simulateConversion(inputPath, outputDir, modelId, socketIo = null) {
    console.log('🔄 Имитация конвертации для демонстрации...');
    
    if (socketIo) {
      socketIo.emit('conversion-started', { modelId, stage: 'Имитация конвертации (демо режим)' });
    }

    // Имитируем процесс конвертации с задержками
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    if (socketIo) {
      socketIo.emit('conversion-progress', {
        modelId,
        stage: 'Анализ исходного файла...',
        progress: 25
      });
    }

    await new Promise(resolve => setTimeout(resolve, 1500));
    
    if (socketIo) {
      socketIo.emit('conversion-progress', {
        modelId,
        stage: 'Конвертация геометрии...',
        progress: 50
      });
    }

    await new Promise(resolve => setTimeout(resolve, 2000));
    
    if (socketIo) {
      socketIo.emit('conversion-progress', {
        modelId,
        stage: 'Обработка материалов...',
        progress: 75
      });
    }

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Создаем фиктивный FBX файл для демонстрации
    const outputPath = path.join(outputDir, `${modelId}.fbx`);
    const demoContent = `; FBX 7.4.0 project file
; Demo conversion from .max file
; This is a simulated FBX file for demonstration purposes
; In real implementation, this would be generated by Autodesk FBX Converter

FBXHeaderExtension:  {
    FBXHeaderVersion: 1003
    FBXVersion: 7400
    CreationTimeStamp:  {
        Version: 1000
        Year: 2024
        Month: 1
        Day: 1
        Hour: 12
        Minute: 0
        Second: 0
        Millisecond: 0
    }
    Creator: "3D Model Viewer Demo Converter"
}

; Demo model data would go here...
`;

    await fs.writeFile(outputPath, demoContent);
    const stats = await fs.stat(outputPath);

    if (socketIo) {
      socketIo.emit('conversion-completed', {
        modelId,
        outputPath: `/uploads/converted/${modelId}.fbx`,
        fileSize: stats.size,
        isDemo: true
      });
    }

    return {
      success: true,
      outputPath,
      fileSize: stats.size,
      isDemo: true
    };
  }

  /**
   * Получает информацию о конвертируемых файлах
   */
  getConversionStatus() {
    return {
      activeConversions: Array.from(this.isConverting),
      count: this.isConverting.size
    };
  }
}

module.exports = new ModelConverter();
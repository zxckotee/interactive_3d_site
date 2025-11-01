const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs-extra');

class AutodeskFBXConverter {
  constructor() {
    // Пути к FBX Converter в зависимости от платформы
    this.converterPaths = this.getConverterPaths();
    this.isConverting = new Set();
  }

  /**
   * Определяет пути к FBX Converter в зависимости от платформы
   */
  getConverterPaths() {
    const platform = process.platform;
    
    if (platform === 'win32') {
      // Windows: стандартные места установки FBX Converter
      return [
        'FbxConverter',  // если в PATH
        'C:\\Program Files\\Autodesk\\FBX\\FBX Converter\\2013.3\\bin\\FbxConverter.exe',
        'C:\\Program Files\\Autodesk\\FBX\\FBX Converter\\2014.1\\bin\\FbxConverter.exe',
        'C:\\Program Files\\Autodesk\\FBX\\FBX Converter\\2019.0\\bin\\FbxConverter.exe',
        'C:\\Program Files (x86)\\Autodesk\\FBX\\FBX Converter\\2013.3\\bin\\FbxConverter.exe',
        'C:\\Program Files (x86)\\Autodesk\\FBX\\FBX Converter\\2014.1\\bin\\FbxConverter.exe'
      ];
    } else if (platform === 'darwin') {
      // macOS
      return [
        'FbxConverter',
        '/Applications/Autodesk/FBX Converter/2013.3/bin/FbxConverter',
        '/Applications/Autodesk/FBX Converter/2014.1/bin/FbxConverter'
      ];
    } else {
      // Linux
      return [
        'FbxConverter',
        '/usr/local/bin/FbxConverter',
        '/opt/Autodesk/FBX/FBX Converter/2013.3/bin/FbxConverter',
        '/opt/Autodesk/FBX/FBX Converter/2014.1/bin/FbxConverter'
      ];
    }
  }

  /**
   * Проверяет доступность FBX Converter
   */
  async checkApiAvailability() {
    for (const converterPath of this.converterPaths) {
      const isAvailable = await this.testConverterPath(converterPath);
      if (isAvailable) {
        this.converterPath = converterPath; // Сохраняем рабочий путь
        return true;
      }
    }
    return false;
  }

  /**
   * Тестирует конкретный путь к FBX Converter
   */
  async testConverterPath(converterPath) {
    return new Promise((resolve) => {
      // FBX Converter показывает help при запуске без параметров
      const testProcess = spawn(converterPath, [], { 
        stdio: 'pipe',
        timeout: 10000 
      });
      
      let output = '';
      
      testProcess.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      testProcess.stderr.on('data', (data) => {
        output += data.toString();
      });
      
      testProcess.on('error', () => {
        resolve(false);
      });
      
      testProcess.on('close', (code) => {
        // FBX Converter при запуске без параметров выдает help и код 1
        // Проверяем наличие строк характерных для FBX Converter
        const isFbxConverter = output.includes('FBX Converter') || 
                              output.includes('Autodesk') ||
                              output.includes('Usage:') ||
                              code === 1; // часто возвращает 1 при отсутствии параметров
        resolve(isFbxConverter);
      });
      
      // Таймаут для зависших процессов  
      setTimeout(() => {
        testProcess.kill();
        resolve(false);
      }, 10000);
    });
  }

  /**
   * Конвертирует .max файл через FBX Converter
   * @param {string} inputPath - Путь к исходному .max файлу
   * @param {string} outputDir - Директория для сохранения
   * @param {string} modelId - ID модели
   * @param {function} updateStatus - Функция обновления статуса
   */
  async convertModel(inputPath, outputDir, modelId, updateStatus = null) {
    if (this.isConverting.has(modelId)) {
      throw new Error('Конвертация уже выполняется для этой модели');
    }

    // Проверяем FBX Converter
    const converterAvailable = await this.checkApiAvailability();
    if (!converterAvailable) {
      throw new Error('Autodesk FBX Converter не найден. Скачайте с https://www.autodesk.com/developer-network/platform-technologies/fbx-converter-archives');
    }

    this.isConverting.add(modelId);
    console.log(`🔧 Начинаем конвертацию через FBX Converter: ${path.basename(inputPath)}`);

    try {
      return await this.convertWithFBXConverter(inputPath, outputDir, modelId, updateStatus);
    } finally {
      this.isConverting.delete(modelId);
    }
  }

  /**
   * Выполняет конвертацию через FBX Converter
   */
  async convertWithFBXConverter(inputPath, outputDir, modelId, updateStatus) {
    const outputPath = path.join(outputDir, `${modelId}.fbx`);
    const inputExt = path.extname(inputPath).toLowerCase();
    
    if (updateStatus) {
      updateStatus(modelId, 'converting', 'Подготовка FBX Converter...');
    }

    // Проверяем что входной файл поддерживается
    const supportedInputs = ['.max', '.3ds', '.obj', '.dae', '.fbx'];
    if (!supportedInputs.includes(inputExt)) {
      throw new Error(`Формат ${inputExt} не поддерживается FBX Converter. Поддерживаются: ${supportedInputs.join(', ')}`);
    }

    return new Promise((resolve, reject) => {
      // Аргументы для FBX Converter
      const args = [
        inputPath,        // Входной файл
        outputPath,       // Выходной файл
        '/e',            // Экспорт
        '/ascii',        // ASCII формат (опционально)
        '/f201400'       // FBX версия 2014.0 (совместимость)
      ];

      if (updateStatus) {
        updateStatus(modelId, 'converting', 'Запуск FBX Converter...');
      }

      console.log(`🚀 Запуск FBX Converter: ${this.converterPath} ${args.join(' ')}`);
      
      const converterProcess = spawn(this.converterPath, args, {
        stdio: ['pipe', 'pipe', 'pipe']
      });
      
      let stdout = '';
      let stderr = '';

      converterProcess.stdout.on('data', (data) => {
        const output = data.toString();
        stdout += output;
        console.log('FBX Converter output:', output.trim());
        
        // Обновляем статус на основе вывода
        if (output.includes('Processing') && updateStatus) {
          updateStatus(modelId, 'converting', 'Обработка файла...');
        }
        if (output.includes('Converting') && updateStatus) {
          updateStatus(modelId, 'converting', 'Конвертация геометрии...');
        }
        if (output.includes('Writing') && updateStatus) {
          updateStatus(modelId, 'converting', 'Запись FBX файла...');
        }
      });

      converterProcess.stderr.on('data', (data) => {
        const errorOutput = data.toString();
        stderr += errorOutput;
        console.log('FBX Converter stderr:', errorOutput.trim());
      });

      converterProcess.on('close', async (code) => {
        try {
          console.log(`📊 FBX Converter завершен с кодом: ${code}`);
          
          if (code === 0) {
            // Проверяем что файл создан
            const exists = await fs.pathExists(outputPath);
            if (!exists) {
              throw new Error('FBX Converter завершился успешно, но выходной файл не создан');
            }

            const stats = await fs.stat(outputPath);
            console.log(`✅ FBX конвертация завершена: ${outputPath} (${stats.size} байт)`);
            
            if (updateStatus) {
              updateStatus(modelId, 'completed', 'Сконвертировано через Autodesk FBX Converter');
            }

            resolve({
              success: true,
              outputPath,
              fileSize: stats.size,
              converter: 'Autodesk FBX Converter'
            });
            
          } else {
            const errorMsg = `FBX Converter завершился с ошибкой (код ${code})\nStderr: ${stderr}\nStdout: ${stdout}`;
            console.error('❌ Ошибка FBX конвертации:', errorMsg);
            
            if (updateStatus) {
              updateStatus(modelId, 'failed', 'Ошибка конвертации в FBX Converter');
            }
            
            reject(new Error(errorMsg));
          }
        } catch (error) {
          reject(error);
        }
      });

      converterProcess.on('error', (error) => {
        console.error('❌ Ошибка запуска FBX Converter:', error.message);
        
        if (updateStatus) {
          updateStatus(modelId, 'failed', `Ошибка запуска FBX Converter: ${error.message}`);
        }
        
        reject(new Error(`Не удалось запустить FBX Converter: ${error.message}`));
      });

      // Таймаут для длительных операций (10 минут)
      setTimeout(() => {
        if (!converterProcess.killed) {
          converterProcess.kill();
          reject(new Error('Превышен таймаут конвертации (10 минут)'));
        }
      }, 600000);
    });
  }

  /**
   * Получает информацию о поддерживаемых форматах
   */
  getSupportedFormats() {
    return {
      input: ['.max', '.3ds', '.obj', '.dae', '.fbx'],
      output: ['.fbx'],
      note: 'Основной формат для .max файлов - официальный конвертер Autodesk'
    };
  }

  /**
   * Получает статус конвертации
   */
  getConversionStatus() {
    return {
      activeConversions: Array.from(this.isConverting),
      count: this.isConverting.size,
      converter: 'Autodesk FBX Converter',
      supported: this.getSupportedFormats()
    };
  }
}

module.exports = new AutodeskFBXConverter();
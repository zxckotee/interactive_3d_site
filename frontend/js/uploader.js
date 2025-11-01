/**
 * Модуль загрузки файлов
 * Обрабатывает загрузку .max файлов и отслеживает прогресс
 */

class FileUploader {
  constructor() {
    this.isUploading = false;
    this.currentUpload = null;
    this.modal = null;
    this.fileInput = null;
    
    this.init();
  }

  /**
   * Инициализация компонента
   */
  init() {
    // Получаем элементы DOM
    this.modal = document.getElementById('uploadModal');
    this.fileInput = document.getElementById('fileInput');
    this.uploadZone = document.getElementById('uploadZone');
    this.uploadContent = document.getElementById('uploadContent');
    this.uploadProgress = document.getElementById('uploadProgress');
    
    // Привязываем обработчики событий
    this.bindEvents();
    
    console.log('📤 Модуль загрузки инициализирован');
  }

  /**
   * Привязка обработчиков событий
   */
  bindEvents() {
    // Кнопки открытия модала загрузки
    const uploadBtns = ['uploadBtn', 'welcomeUploadBtn'];
    uploadBtns.forEach(btnId => {
      const btn = document.getElementById(btnId);
      if (btn) {
        btn.addEventListener('click', () => this.openModal());
      }
    });

    // Закрытие модала
    const closeBtn = document.getElementById('closeUploadModal');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.closeModal());
    }

    // Закрытие модала по клику на фон
    if (this.modal) {
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) {
          this.closeModal();
        }
      });
    }

    // Кнопка выбора файла
    const browseBtn = document.getElementById('browseBtn');
    if (browseBtn) {
      browseBtn.addEventListener('click', () => {
        if (this.fileInput) {
          this.fileInput.click();
        }
      });
    }

    // Изменение файла в input
    if (this.fileInput) {
      this.fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          this.handleFile(file);
        }
      });
    }

    // Drag & Drop для зоны загрузки
    if (this.uploadZone) {
      this.uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        this.uploadZone.classList.add('dragover');
      });

      this.uploadZone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        this.uploadZone.classList.remove('dragover');
      });

      this.uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        this.uploadZone.classList.remove('dragover');
        
        const files = Array.from(e.dataTransfer.files);
        const maxFile = files.find(file => 
          file.name.toLowerCase().endsWith('.max')
        );
        
        if (maxFile) {
          this.handleFile(maxFile);
        } else {
          this.showError('Пожалуйста, выберите .max файл');
        }
      });

      // Клик по зоне загрузки
      this.uploadZone.addEventListener('click', () => {
        if (!this.isUploading && this.fileInput) {
          this.fileInput.click();
        }
      });
    }

    // WebSocket события для отслеживания прогресса
    window.api.on('conversion-started', (data) => {
      this.onConversionStarted(data);
    });

    window.api.on('conversion-progress', (data) => {
      this.onConversionProgress(data);
    });

    window.api.on('conversion-completed', (data) => {
      this.onConversionCompleted(data);
    });

    window.api.on('conversion-failed', (data) => {
      this.onConversionFailed(data);
    });
  }

  /**
   * Открытие модала загрузки
   */
  openModal() {
    if (this.modal) {
      this.modal.classList.add('visible');
      this.resetModal();
    }
  }

  /**
   * Закрытие модала загрузки
   */
  closeModal() {
    if (this.modal && !this.isUploading) {
      this.modal.classList.remove('visible');
      this.resetModal();
    }
  }

  /**
   * Сброс состояния модала
   */
  resetModal() {
    if (this.uploadContent) {
      this.uploadContent.style.display = 'block';
    }
    if (this.uploadProgress) {
      this.uploadProgress.style.display = 'none';
    }
    if (this.fileInput) {
      this.fileInput.value = '';
    }
    this.currentUpload = null;
  }

  /**
   * Обработка выбранного файла
   */
  async handleFile(file) {
    // Валидация файла
    if (!this.validateFile(file)) {
      return;
    }

    console.log('📁 Выбран файл для загрузки:', file.name);

    try {
      this.isUploading = true;
      this.showUploadProgress();
      
      this.updateProgress('Подготовка к загрузке...', 0);

      // Загрузка файла
      const result = await window.api.uploadFile(file, (progress) => {
        this.updateProgress(`Загрузка файла... ${Math.round(progress)}%`, progress);
      });

      console.log('✅ Файл успешно загружен:', result);
      
      this.currentUpload = {
        modelId: result.modelId,
        originalName: result.originalName,
        fileSize: result.fileSize
      };

      this.updateProgress('Файл загружен, ожидаем начала конвертации...', 100);

      // Показуем уведомление об успешной загрузке
      window.notifications.show('success', 'Загрузка завершена', 
        `Файл ${result.originalName} успешно загружен. Начинаем конвертацию...`);

    } catch (error) {
      console.error('❌ Ошибка загрузки файла:', error);
      this.handleUploadError(error);
    }
  }

  /**
   * Валидация файла
   */
  validateFile(file) {
    // Проверка расширения
    if (!file.name.toLowerCase().endsWith('.max')) {
      this.showError('Неподдерживаемый формат файла. Поддерживаются только .max файлы');
      return false;
    }

    // Проверка размера (100 МБ)
    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      this.showError(`Файл слишком большой. Максимальный размер: ${window.api.formatFileSize(maxSize)}`);
      return false;
    }

    // Проверка, что файл не пустой
    if (file.size === 0) {
      this.showError('Файл не может быть пустым');
      return false;
    }

    return true;
  }

  /**
   * Показ прогресса загрузки
   */
  showUploadProgress() {
    if (this.uploadContent) {
      this.uploadContent.style.display = 'none';
    }
    if (this.uploadProgress) {
      this.uploadProgress.style.display = 'block';
    }
  }

  /**
   * Обновление прогресса
   */
  updateProgress(message, percent, details = '') {
    const progressTitle = document.getElementById('progressTitle');
    const progressText = document.getElementById('progressText');
    const progressFill = document.getElementById('progressFill');
    const progressDetails = document.getElementById('progressDetails');

    if (progressTitle) {
      progressTitle.textContent = message;
    }
    
    if (progressText) {
      progressText.textContent = `${Math.round(percent)}%`;
    }
    
    if (progressFill) {
      progressFill.style.width = `${percent}%`;
    }
    
    if (progressDetails && details) {
      progressDetails.innerHTML = `<small>${details}</small>`;
    }
  }

  /**
   * Обработка начала конвертации
   */
  onConversionStarted(data) {
    if (this.currentUpload && data.modelId === this.currentUpload.modelId) {
      this.updateProgress(data.stage || 'Начало конвертации...', 100);
      console.log('🔄 Конвертация начата для:', data.modelId);
    }
  }

  /**
   * Обработка прогресса конвертации
   */
  onConversionProgress(data) {
    if (this.currentUpload && data.modelId === this.currentUpload.modelId) {
      const progress = data.progress || 50;
      this.updateProgress(
        data.stage || 'Конвертация в процессе...',
        progress,
        data.output ? `<code>${data.output}</code>` : ''
      );
      console.log('⏳ Прогресс конвертации:', progress + '%');
    }
  }

  /**
   * Обработка завершения конвертации
   */
  onConversionCompleted(data) {
    if (this.currentUpload && data.modelId === this.currentUpload.modelId) {
      this.updateProgress('Конвертация завершена!', 100, 
        data.isDemo ? 'Демо режим: создан пример FBX файла' : 'FBX файл готов к просмотру');
      
      console.log('✅ Конвертация завершена успешно');
      
      // Показываем уведомление
      window.notifications.show('success', 'Конвертация завершена', 
        `Модель ${this.currentUpload.originalName} готова к просмотру`);
      
      // Обновляем список моделей
      if (window.modelsManager) {
        window.modelsManager.loadModels();
      }

      // Закрываем модал через 2 секунды
      setTimeout(() => {
        this.finishUpload();
      }, 2000);
    }
  }

  /**
   * Обработка ошибки конвертации
   */
  onConversionFailed(data) {
    if (this.currentUpload && data.modelId === this.currentUpload.modelId) {
      console.error('❌ Ошибка конвертации:', data.error);
      this.handleUploadError(new Error(data.error));
    }
  }

  /**
   * Обработка ошибки загрузки
   */
  handleUploadError(error) {
    this.isUploading = false;
    
    this.updateProgress('Ошибка!', 0, 
      `<span style="color: var(--danger-color);">${error.message}</span>`);

    window.notifications.show('error', 'Ошибка загрузки', error.message);

    // Возвращаемся к выбору файла через 3 секунды
    setTimeout(() => {
      this.resetModal();
    }, 3000);
  }

  /**
   * Завершение загрузки
   */
  finishUpload() {
    this.isUploading = false;
    this.closeModal();
    
    // Если это первая модель, скрываем welcome screen
    const welcomeScreen = document.getElementById('welcomeScreen');
    if (welcomeScreen) {
      welcomeScreen.style.display = 'none';
    }
  }

  /**
   * Показ ошибки
   */
  showError(message) {
    window.notifications.show('error', 'Ошибка', message);
  }

  /**
   * Получение информации о текущей загрузке
   */
  getCurrentUpload() {
    return this.currentUpload;
  }

  /**
   * Проверка, выполняется ли загрузка
   */
  isCurrentlyUploading() {
    return this.isUploading;
  }
}

// Инициализация при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
  window.uploader = new FileUploader();
});

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
  module.exports = FileUploader;
}
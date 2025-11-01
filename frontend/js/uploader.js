/**
 * Модуль загрузки файлов
 * Обеспечивает загрузку .max файлов на сервер для конвертации
 */

class Uploader {
  constructor() {
    this.fileInput = null;
    this.uploadZone = null;
    this.uploadModal = null;
    this.isUploading = false;
    this.currentUpload = null;
    
    this.maxFileSize = 2 * 1024 * 1024 * 1024; // 2 GB
    this.allowedExtensions = ['.max'];
    
    this.init();
  }

  /**
   * Инициализация загрузчика
   */
  init() {
    this.setupElements();
    this.setupEventListeners();
    this.setupDragAndDrop();
    
    console.log('📤 Модуль загрузки инициализирован');
  }

  /**
   * Настройка элементов DOM
   */
  setupElements() {
    this.fileInput = document.getElementById('fileInput');
    this.uploadZone = document.getElementById('uploadZone');
    this.uploadModal = document.getElementById('uploadModal');
    
    if (!this.fileInput || !this.uploadZone || !this.uploadModal) {
      console.error('❌ Не все элементы загрузчика найдены');
      return;
    }
  }

  /**
   * Настройка обработчиков событий
   */
  setupEventListeners() {
    // Кнопки модального окна (uploadBtn и welcomeUploadBtn обрабатываются в main.js)
    const closeModal = document.getElementById('closeUploadModal');
    const browseBtn = document.getElementById('browseBtn');

    if (closeModal) {
      closeModal.addEventListener('click', () => this.closeModal());
    }

    if (browseBtn) {
      browseBtn.addEventListener('click', () => this.selectFile());
    }

    // Выбор файла
    if (this.fileInput) {
      this.fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
          this.handleFile(e.target.files[0]);
        }
      });
    }

    // Закрытие модального окна при клике снаружи
    if (this.uploadModal) {
      this.uploadModal.addEventListener('click', (e) => {
        if (e.target === this.uploadModal) {
          this.closeModal();
        }
      });
    }
  }

  /**
   * Настройка drag and drop
   */
  setupDragAndDrop() {
    if (!this.uploadZone) return;

    // Предотвращаем стандартное поведение браузера
    const preventDefault = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };

    // Добавляем визуальные эффекты при перетаскивании
    const addDragClass = () => {
      this.uploadZone.classList.add('drag-over');
    };

    const removeDragClass = () => {
      this.uploadZone.classList.remove('drag-over');
    };

    // События для drag and drop
    this.uploadZone.addEventListener('drag', preventDefault);
    this.uploadZone.addEventListener('dragstart', preventDefault);
    this.uploadZone.addEventListener('dragend', preventDefault);
    this.uploadZone.addEventListener('dragover', (e) => {
      preventDefault(e);
      addDragClass();
    });
    this.uploadZone.addEventListener('dragenter', (e) => {
      preventDefault(e);
      addDragClass();
    });
    this.uploadZone.addEventListener('dragleave', (e) => {
      preventDefault(e);
      removeDragClass();
    });

    this.uploadZone.addEventListener('drop', (e) => {
      preventDefault(e);
      removeDragClass();
      
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        this.handleFile(files[0]);
      }
    });

    // Добавляем CSS для drag and drop
    this.addDragDropStyles();
  }

  /**
   * Добавление стилей для drag and drop
   */
  addDragDropStyles() {
    if (document.getElementById('uploader-styles')) return;

    const styles = document.createElement('style');
    styles.id = 'uploader-styles';
    styles.textContent = `
      .upload-zone {
        transition: all 0.3s ease;
        cursor: pointer;
      }

      .upload-zone:hover {
        border-color: #007bff;
        background: rgba(0, 123, 255, 0.05);
      }

      .upload-zone.drag-over {
        border-color: #28a745;
        background: rgba(40, 167, 69, 0.1);
        transform: scale(1.02);
      }

      .upload-progress {
        transition: opacity 0.3s ease;
      }

      .progress-bar {
        background: #e9ecef;
        border-radius: 4px;
        overflow: hidden;
        height: 8px;
      }

      .progress-fill {
        background: linear-gradient(90deg, #007bff, #0056b3);
        height: 100%;
        transition: width 0.3s ease;
        border-radius: 4px;
      }
    `;
    
    document.head.appendChild(styles);
  }

  /**
   * Открытие модального окна
   */
  openModal() {
    if (this.uploadModal) {
      this.uploadModal.style.display = 'flex';
      // Добавляем небольшую задержку для анимации
      setTimeout(() => {
        this.uploadModal.classList.add('visible');
      }, 10);
      this.resetUploadState();
    }
  }

  /**
   * Закрытие модального окна
   */
  closeModal() {
    if (this.uploadModal && !this.isUploading) {
      this.uploadModal.classList.remove('visible');
      // Скрываем после анимации
      setTimeout(() => {
        this.uploadModal.style.display = 'none';
      }, 300);
      this.resetUploadState();
    }
  }

  /**
   * Сброс состояния загрузки
   */
  resetUploadState() {
    this.isUploading = false;
    this.currentUpload = null;
    
    const uploadContent = document.getElementById('uploadContent');
    const uploadProgress = document.getElementById('uploadProgress');
    
    if (uploadContent) uploadContent.style.display = 'block';
    if (uploadProgress) uploadProgress.style.display = 'none';
    
    if (this.fileInput) {
      this.fileInput.value = '';
    }
  }

  /**
   * Выбор файла через диалог
   */
  selectFile() {
    if (this.fileInput) {
      this.fileInput.click();
    }
  }

  /**
   * Обработка выбранного файла
   */
  async handleFile(file) {
    // Проверяем файл
    const validation = this.validateFile(file);
    if (!validation.valid) {
      if (window.notifications) {
        window.notifications.error('Ошибка файла', validation.error);
      }
      return;
    }

    console.log('📁 Выбран файл:', file.name);
    
    try {
      await this.uploadFile(file);
    } catch (error) {
      console.error('❌ Ошибка загрузки файла:', error);
      
      if (window.notifications) {
        window.notifications.error(
          'Ошибка загрузки', 
          'Не удалось загрузить файл. Попробуйте еще раз.'
        );
      }
      
      this.resetUploadState();
    }
  }

  /**
   * Валидация файла
   */
  validateFile(file) {
    // Проверяем расширение
    const extension = '.' + file.name.split('.').pop().toLowerCase();
    if (!this.allowedExtensions.includes(extension)) {
      return {
        valid: false,
        error: `Поддерживаются только файлы: ${this.allowedExtensions.join(', ')}`
      };
    }

    // Проверяем размер
    if (file.size > this.maxFileSize) {
      return {
        valid: false,
        error: `Размер файла не должен превышать ${this.formatFileSize(this.maxFileSize)}`
      };
    }

    return { valid: true };
  }

  /**
   * Загрузка файла на сервер
   */
  async uploadFile(file) {
    if (this.isUploading) {
      console.warn('⚠️ Уже идет процесс загрузки');
      return;
    }

    this.isUploading = true;
    this.showUploadProgress();

    try {
      // Проверяем доступность API
      if (!window.api) {
        throw new Error('API не инициализирован');
      }

      // Загружаем файл с отслеживанием прогресса
      const result = await window.api.uploadFile(file, (progress) => {
        this.updateProgress(progress, 'Загрузка файла...');
      });

      console.log('✅ Файл успешно загружен:', result);

      // Показываем успех загрузки
      this.updateProgress(100, 'Файл загружен! Начинаем конвертацию...');
      
      if (window.notifications) {
        window.notifications.success(
          'Файл загружен!',
          'Начинаем конвертацию в FBX формат'
        );
      }

      // Начинаем отслеживание конвертации
      if (result.modelId) {
        await this.trackConversion(result.modelId);
      }

      // Закрываем модальное окно
      setTimeout(() => {
        this.closeModal();
        // Обновляем список моделей
        if (window.modelsManager) {
          window.modelsManager.refresh();
        }
      }, 1000);

      return result;
      
    } catch (error) {
      console.error('❌ Ошибка загрузки:', error);
      throw error;
    }
  }

  /**
   * Показ прогресса загрузки
   */
  showUploadProgress() {
    const uploadContent = document.getElementById('uploadContent');
    const uploadProgress = document.getElementById('uploadProgress');
    
    if (uploadContent) uploadContent.style.display = 'none';
    if (uploadProgress) uploadProgress.style.display = 'block';
    
    this.updateProgress(0, 'Подготовка к загрузке...');
  }

  /**
   * Обновление прогресса
   */
  updateProgress(percentage, message = '') {
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    const progressDetails = document.getElementById('progressDetails');
    
    if (progressFill) {
      progressFill.style.width = percentage + '%';
    }
    
    if (progressText) {
      progressText.textContent = Math.round(percentage) + '%';
    }
    
    if (progressDetails && message) {
      progressDetails.innerHTML = `<small>${message}</small>`;
    }
  }

  /**
   * Отслеживание прогресса конвертации
   */
  async trackConversion(modelId) {
    let attempts = 0;
    const maxAttempts = 30; // 60 секунд максимум (30 * 2 сек)
    
    const checkStatus = async () => {
      try {
        const statusResponse = await window.api.getConversionStatus(modelId);
        
        if (statusResponse.success && statusResponse.model) {
          const status = statusResponse.model.status;
          
          if (status === 'converted') {
            if (window.notifications) {
              window.notifications.success(
                'Конвертация завершена!',
                'Модель готова для просмотра'
              );
            }
            return;
          } else if (status === 'error') {
            if (window.notifications) {
              window.notifications.error(
                'Ошибка конвертации',
                'Не удалось сконвертировать модель'
              );
            }
            return;
          }
        }
        
        // Если конвертация еще идет и не превышено максимальное количество попыток
        if (attempts < maxAttempts) {
          attempts++;
          setTimeout(checkStatus, 2000); // Повторить через 2 секунды
        } else {
          if (window.notifications) {
            window.notifications.warning(
              'Конвертация занимает больше времени',
              'Проверьте статус позже'
            );
          }
        }
        
      } catch (error) {
        console.error('❌ Ошибка проверки статуса конвертации:', error);
      }
    };
    
    // Начинаем проверку через 3 секунды после загрузки
    setTimeout(checkStatus, 3000);
  }

  /**
   * Форматирование размера файла
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Байт';
    
    const k = 1024;
    const sizes = ['Байт', 'КБ', 'МБ', 'ГБ'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Получение информации о текущей загрузке
   */
  getUploadInfo() {
    return {
      isUploading: this.isUploading,
      currentUpload: this.currentUpload,
      maxFileSize: this.maxFileSize,
      allowedExtensions: this.allowedExtensions
    };
  }
}

// Экспорт по умолчанию
export default Uploader;
/**
 * Менеджер моделей
 * Управляет загрузкой, отображением и удалением 3D моделей
 */

class ModelsManager {
  constructor() {
    this.models = [];
    this.currentModel = null;
    this.container = null;
    this.emptyState = null;
    this.modelCount = null;
    
    this.init();
  }

  /**
   * Инициализация менеджера моделей
   */
  init() {
    this.setupElements();
    this.setupEventListeners();
    this.loadModels();
    
    console.log('📚 Менеджер моделей инициализирован');
  }

  /**
   * Настройка элементов DOM
   */
  setupElements() {
    this.container = document.getElementById('modelsList');
    this.emptyState = document.getElementById('emptyState');
    this.modelCount = document.getElementById('modelCount');
    
    if (!this.container) {
      console.error('❌ Контейнер для списка моделей не найден');
      return;
    }
  }

  /**
   * Настройка обработчиков событий
   */
  setupEventListeners() {
    console.log('📡 События модели привязаны');
  }

  /**
   * Загрузка списка моделей с сервера
   */
  async loadModels() {
    try {
      console.log('📥 Загрузка списка моделей...');
      
      if (!window.api) {
        throw new Error('API не инициализирован');
      }

      const response = await window.api.getModels();
      
      if (response.success) {
        this.models = response.data || [];
        this.renderModels();
        this.updateStats();
        
        console.log('✅ Загружено моделей:', this.models.length);
      } else {
        throw new Error(response.message || 'Ошибка загрузки моделей');
      }
      
    } catch (error) {
      console.error('❌ Ошибка загрузки моделей:', error);
      
      if (window.notifications) {
        window.notifications.error('Ошибка сети', 'Не удалось загрузить список моделей');
      }
      
      // Показываем пустое состояние
      this.showEmptyState();
    }
  }

  /**
   * Отображение списка моделей
   */
  renderModels() {
    if (!this.container) return;

    // Удаляем только элементы моделей, оставляя emptyState
    const modelItems = this.container.querySelectorAll('.model-item');
    modelItems.forEach(item => item.remove());
    
    if (this.models.length === 0) {
      this.showEmptyState();
      return;
    }

    // Скрываем пустое состояние
    if (this.emptyState) {
      this.emptyState.style.display = 'none';
    }

    // Создаем элементы для каждой модели
    this.models.forEach(model => {
      const modelElement = this.createModelElement(model);
      this.container.appendChild(modelElement);
    });
  }

  /**
   * Создание элемента модели
   */
  createModelElement(model) {
    const modelDiv = document.createElement('div');
    modelDiv.className = 'model-item';
    modelDiv.dataset.modelId = model.id;

    const statusClass = this.getStatusClass(model.status);
    const statusText = this.getStatusText(model.status);

    modelDiv.innerHTML = `
      <div class="model-preview">
        <div class="model-icon">
          <svg width="24" height="24" viewBox="0 0 24 24">
            <path fill="currentColor" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
          </svg>
        </div>
        <div class="model-status ${statusClass}" title="${statusText}"></div>
      </div>
      
      <div class="model-info">
        <h4 class="model-name">${model.originalName || model.name || 'Неизвестная модель'}</h4>
        <div class="model-details">
          <span class="model-size">${this.formatFileSize(model.size || 0)}</span>
          <span class="model-date">${this.formatDate(model.createdAt || new Date())}</span>
        </div>
        <div class="model-status-text ${statusClass}">${statusText}</div>
      </div>
      
      <div class="model-actions">
        ${model.status === 'converted' ? `
          <button class="btn btn-sm btn-primary model-view-btn" title="Просмотреть">
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path fill="currentColor" d="M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17M12,4.5C7,4.5 2.73,7.61 1,12C2.73,16.39 7,19.5 12,19.5C17,19.5 21.27,16.39 23,12C21.27,7.61 17,4.5 12,4.5Z"/>
            </svg>
          </button>
        ` : ''}
        
        <button class="btn btn-sm btn-outline model-delete-btn" title="Удалить">
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path fill="currentColor" d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/>
          </svg>
        </button>
      </div>
    `;

    // Добавляем обработчики событий
    this.setupModelEventListeners(modelDiv, model);

    return modelDiv;
  }

  /**
   * Настройка обработчиков для элемента модели
   */
  setupModelEventListeners(element, model) {
    // Просмотр модели
    const viewBtn = element.querySelector('.model-view-btn');
    if (viewBtn) {
      viewBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.viewModel(model);
      });
    }

    // Удаление модели
    const deleteBtn = element.querySelector('.model-delete-btn');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.deleteModel(model);
      });
    }

    // Клик по элементу модели
    element.addEventListener('click', () => {
      if (model.status === 'converted') {
        this.viewModel(model);
      }
    });
  }

  /**
   * Просмотр модели в 3D viewer
   */
  async viewModel(model) {
    try {
      console.log('👁️ Открытие модели:', model.name);
      
      if (!window.viewer3d || !window.viewer3d.isInitialized) {
        throw new Error('3D Viewer не инициализирован');
      }

      // Показываем уведомление о загрузке
      const loadingNotification = window.notifications ? 
        window.notifications.progress('Загрузка модели', `Загружаем ${model.originalName || model.name}...`, 10000) 
        : null;

      // Строим URL для FBX файла
      const modelUrl = `/uploads/converted/${model.id}/${model.convertedName || model.name}`;
      
      // Загружаем модель в 3D viewer
      await window.viewer3d.loadModel(modelUrl);
      
      // Скрываем экран приветствия
      const welcomeScreen = document.getElementById('welcomeScreen');
      if (welcomeScreen) {
        welcomeScreen.style.display = 'none';
      }

      // Показываем информацию о модели
      this.showModelInfo(model);
      
      this.currentModel = model;
      
      // Скрываем уведомление о загрузке
      if (loadingNotification && window.notifications) {
        window.notifications.hide(loadingNotification);
      }

      if (window.notifications) {
        window.notifications.success('Модель загружена', `${model.originalName || model.name} готова к просмотру`);
      }

      console.log('✅ Модель успешно загружена в viewer');
      
    } catch (error) {
      console.error('❌ Ошибка загрузки модели в viewer:', error);
      
      if (window.notifications) {
        window.notifications.error('Ошибка загрузки', 'Не удалось загрузить модель в 3D viewer');
      }
    }
  }

  /**
   * Показ информации о модели
   */
  showModelInfo(model) {
    const modelInfo = document.getElementById('modelInfo');
    const modelName = document.getElementById('currentModelName');
    const modelSize = document.getElementById('modelSize');
    const modelDate = document.getElementById('modelDate');

    if (modelInfo) {
      modelInfo.style.display = 'block';
    }

    if (modelName) {
      modelName.textContent = model.originalName || model.name || 'Неизвестная модель';
    }

    if (modelSize) {
      modelSize.textContent = this.formatFileSize(model.size || 0);
    }

    if (modelDate) {
      modelDate.textContent = this.formatDate(model.createdAt || new Date());
    }
  }

  /**
   * Удаление модели
   */
  async deleteModel(model) {
    if (!confirm(`Удалить модель "${model.originalName || model.name}"?`)) {
      return;
    }

    try {
      console.log('🗑️ Удаление модели:', model.name);
      
      if (!window.api) {
        throw new Error('API не инициализирован');
      }

      const response = await window.api.deleteModel(model.id);
      
      if (response.success) {
        // Удаляем из списка
        this.models = this.models.filter(m => m.id !== model.id);
        this.renderModels();
        this.updateStats();
        
        if (window.notifications) {
          window.notifications.success('Модель удалена', `${model.originalName || model.name} была удалена`);
        }

        // Если это была текущая модель, очищаем viewer
        if (this.currentModel && this.currentModel.id === model.id) {
          this.clearCurrentModel();
        }
        
        console.log('✅ Модель успешно удалена');
      } else {
        throw new Error(response.message || 'Ошибка удаления модели');
      }
      
    } catch (error) {
      console.error('❌ Ошибка удаления модели:', error);
      
      if (window.notifications) {
        window.notifications.error('Ошибка удаления', 'Не удалось удалить модель');
      }
    }
  }

  /**
   * Очистка текущей модели
   */
  clearCurrentModel() {
    this.currentModel = null;
    
    if (window.viewer3d) {
      window.viewer3d.clear();
    }

    const welcomeScreen = document.getElementById('welcomeScreen');
    if (welcomeScreen) {
      welcomeScreen.style.display = 'flex';
    }

    const modelInfo = document.getElementById('modelInfo');
    if (modelInfo) {
      modelInfo.style.display = 'none';
    }
  }

  /**
   * Показ пустого состояния
   */
  showEmptyState() {
    // Скрываем все элементы моделей
    const modelItems = this.container.querySelectorAll('.model-item');
    modelItems.forEach(item => item.remove());
    
    if (this.emptyState) {
      this.emptyState.style.display = 'block';
    }
  }

  /**
   * Обновление статистики
   */
  updateStats() {
    const totalModels = this.models.length;
    const totalSize = this.models.reduce((sum, model) => sum + (model.size || 0), 0);

    // Обновляем счетчик моделей
    if (this.modelCount) {
      this.modelCount.textContent = `${totalModels} ${this.plural(totalModels, 'модель', 'модели', 'моделей')}`;
    }

    // Обновляем статистику в футере
    const totalModelsEl = document.getElementById('totalModels');
    const totalSizeEl = document.getElementById('totalSize');

    if (totalModelsEl) {
      totalModelsEl.textContent = totalModels;
    }

    if (totalSizeEl) {
      totalSizeEl.textContent = this.formatFileSize(totalSize);
    }
  }

  /**
   * Перезагрузка списка моделей (публичный метод)
   */
  refresh() {
    this.loadModels();
  }

  // Утилиты

  /**
   * Получение CSS класса для статуса
   */
  getStatusClass(status) {
    const statusClasses = {
      'uploading': 'status-uploading',
      'uploaded': 'status-uploaded', 
      'converting': 'status-converting',
      'converted': 'status-converted',
      'error': 'status-error'
    };
    
    return statusClasses[status] || 'status-unknown';
  }

  /**
   * Получение текста для статуса
   */
  getStatusText(status) {
    const statusTexts = {
      'uploading': 'Загрузка...',
      'uploaded': 'Загружен',
      'converting': 'Конвертация...',
      'converted': 'Готов к просмотру',
      'error': 'Ошибка'
    };
    
    return statusTexts[status] || 'Неизвестно';
  }

  /**
   * Форматирование размера файла
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 МБ';  // Показываем 0 МБ вместо 0 Байт для лучшего UX
    
    const k = 1024;
    const sizes = ['Байт', 'КБ', 'МБ', 'ГБ'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Форматирование даты
   */
  formatDate(date) {
    const d = new Date(date);
    return d.toLocaleDateString('ru-RU', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * Склонение слов
   */
  plural(count, singular, few, many) {
    if (count % 10 === 1 && count % 100 !== 11) {
      return singular;
    } else if (count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 10 || count % 100 >= 20)) {
      return few;
    } else {
      return many;
    }
  }

  /**
   * Получение информации о менеджере
   */
  getInfo() {
    return {
      modelsCount: this.models.length,
      currentModel: this.currentModel,
      hasModels: this.models.length > 0
    };
  }
}

// Экспорт по умолчанию
export default ModelsManager;
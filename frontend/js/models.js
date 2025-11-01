/**
 * Менеджер каталога моделей
 * Управляет списком загруженных моделей и их отображением
 */

class ModelsManager {
  constructor() {
    this.models = [];
    this.currentModelId = null;
    this.sidebar = null;
    this.modelsList = null;
    this.modelCount = null;
    this.stats = null;
    
    this.init();
  }

  /**
   * Инициализация менеджера моделей
   */
  init() {
    // Получаем элементы DOM
    this.sidebar = document.getElementById('sidebar');
    this.modelsList = document.getElementById('modelsList');
    this.modelCount = document.getElementById('modelCount');
    this.emptyState = document.getElementById('emptyState');
    
    // Элементы статистики
    this.totalModelsElement = document.getElementById('totalModels');
    this.totalSizeElement = document.getElementById('totalSize');
    
    this.bindEvents();
    this.loadModels();
    
    console.log('📚 Менеджер моделей инициализирован');
  }

  /**
   * Привязка обработчиков событий
   */
  bindEvents() {
    // Кнопка переключения панели
    const togglePanelBtn = document.getElementById('togglePanel');
    if (togglePanelBtn) {
      togglePanelBtn.addEventListener('click', () => {
        this.toggleSidebar();
      });
    }

    // WebSocket события
    window.api.on('conversion-completed', () => {
      this.loadModels();
    });

    window.api.on('model-deleted', (data) => {
      this.removeModelFromList(data.modelId);
    });

    console.log('📡 События модели привязаны');
  }

  /**
   * Загрузка списка моделей с сервера
   */
  async loadModels() {
    try {
      console.log('📥 Загрузка списка моделей...');
      
      const response = await window.api.getModels();
      
      if (response.success) {
        this.models = response.models;
        this.renderModelsList();
        this.updateStats();
        console.log(`✅ Загружено моделей: ${this.models.length}`);
      } else {
        console.error('❌ Ошибка загрузки моделей:', response.message);
        window.notifications.show('error', 'Ошибка', 'Не удалось загрузить список моделей');
      }
    } catch (error) {
      console.error('❌ Ошибка загрузки моделей:', error);
      window.notifications.show('error', 'Ошибка сети', 'Проверьте соединение с сервером');
    }
  }

  /**
   * Отрисовка списка моделей
   */
  renderModelsList() {
    if (!this.modelsList) {
      return;
    }

    // Очищаем список
    this.modelsList.innerHTML = '';

    if (this.models.length === 0) {
      this.showEmptyState();
      return;
    }

    this.hideEmptyState();

    // Создаем элементы для каждой модели
    this.models.forEach(model => {
      const modelElement = this.createModelElement(model);
      this.modelsList.appendChild(modelElement);
    });

    this.updateModelCount();
  }

  /**
   * Создание элемента модели
   */
  createModelElement(model) {
    const modelDiv = document.createElement('div');
    modelDiv.className = 'model-item';
    modelDiv.dataset.modelId = model.id;

    const statusBadge = model.isDemo ? 
      '<span class="model-status demo">ДЕМО</span>' : 
      '<span class="model-status converted">Готово</span>';

    modelDiv.innerHTML = `
      <div class="model-header">
        <div>
          <div class="model-name" title="${model.originalName}">
            ${this.truncateName(model.originalName)}
          </div>
          ${statusBadge}
        </div>
        <div class="model-actions">
          <button class="model-action-btn" data-action="view" title="Просмотр">
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path fill="currentColor" d="M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17M12,4.5C7,4.5 2.73,7.61 1,12C2.73,16.39 7,19.5 12,19.5C17,19.5 21.27,16.39 23,12C21.27,7.61 17,4.5 12,4.5Z"/>
            </svg>
          </button>
          <button class="model-action-btn" data-action="delete" title="Удалить">
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path fill="currentColor" d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/>
            </svg>
          </button>
        </div>
      </div>
      <div class="model-meta">
        <span class="model-size">${window.api.formatFileSize(model.convertedSize || model.originalSize)}</span>
        <span class="model-date">${window.api.formatDate(model.uploadedAt)}</span>
      </div>
    `;

    // Привязываем события
    this.bindModelEvents(modelDiv, model);

    return modelDiv;
  }

  /**
   * Привязка событий для элемента модели
   */
  bindModelEvents(element, model) {
    // Клик по модели для просмотра
    element.addEventListener('click', (e) => {
      if (!e.target.closest('.model-action-btn')) {
        this.selectModel(model);
      }
    });

    // Кнопки действий
    const viewBtn = element.querySelector('[data-action="view"]');
    const deleteBtn = element.querySelector('[data-action="delete"]');

    if (viewBtn) {
      viewBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectModel(model);
      });
    }

    if (deleteBtn) {
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.deleteModel(model);
      });
    }
  }

  /**
   * Выбор модели для просмотра
   */
  async selectModel(model) {
    try {
      console.log('🎯 Выбрана модель:', model.originalName);
      
      // Обновляем активный элемент
      this.setActiveModel(model.id);
      
      // Скрываем welcome screen если он виден
      const welcomeScreen = document.getElementById('welcomeScreen');
      if (welcomeScreen) {
        welcomeScreen.style.display = 'none';
      }

      // Показываем информацию о модели
      this.showModelInfo(model);

      // Загружаем модель в 3D просмотрщик
      if (window.viewer3d && window.viewer3d.isReady()) {
        const modelPath = `http://localhost:6000${model.convertedPath}`;
        const success = await window.viewer3d.loadModel(modelPath);
        
        if (success) {
          this.currentModelId = model.id;
          console.log('✅ Модель загружена в просмотрщик');
          window.notifications.show('success', 'Модель загружена', 
            `${model.originalName} готова к просмотру`);
        } else {
          window.notifications.show('error', 'Ошибка загрузки', 
            'Не удалось загрузить модель в просмотрщик');
        }
      } else {
        window.notifications.show('error', 'Ошибка', '3D просмотрщик не готов');
      }

    } catch (error) {
      console.error('❌ Ошибка выбора модели:', error);
      window.notifications.show('error', 'Ошибка', 'Не удалось загрузить модель');
    }
  }

  /**
   * Удаление модели
   */
  async deleteModel(model) {
    const confirmed = confirm(
      `Вы уверены, что хотите удалить модель "${model.originalName}"?\n\nЭто действие нельзя отменить.`
    );

    if (!confirmed) {
      return;
    }

    try {
      console.log('🗑️ Удаление модели:', model.originalName);
      
      const response = await window.api.deleteModel(model.id);
      
      if (response.success) {
        this.removeModelFromList(model.id);
        
        // Если удаляемая модель была активной, очищаем просмотрщик
        if (this.currentModelId === model.id) {
          this.clearCurrentModel();
        }
        
        window.notifications.show('success', 'Модель удалена', 
          `${model.originalName} успешно удалена`);
        
        console.log('✅ Модель удалена');
      } else {
        window.notifications.show('error', 'Ошибка удаления', 
          response.message || 'Не удалось удалить модель');
      }
    } catch (error) {
      console.error('❌ Ошибка удаления модели:', error);
      window.notifications.show('error', 'Ошибка', 'Не удалось удалить модель');
    }
  }

  /**
   * Удаление модели из списка (локально)
   */
  removeModelFromList(modelId) {
    this.models = this.models.filter(model => model.id !== modelId);
    this.renderModelsList();
    this.updateStats();
  }

  /**
   * Установка активной модели
   */
  setActiveModel(modelId) {
    // Убираем активность у всех элементов
    const allItems = this.modelsList?.querySelectorAll('.model-item') || [];
    allItems.forEach(item => item.classList.remove('active'));

    // Устанавливаем активность для выбранной модели
    const activeItem = this.modelsList?.querySelector(`[data-model-id="${modelId}"]`);
    if (activeItem) {
      activeItem.classList.add('active');
    }
  }

  /**
   * Показ информации о модели
   */
  showModelInfo(model) {
    const modelInfo = document.getElementById('modelInfo');
    const currentModelName = document.getElementById('currentModelName');
    const modelSize = document.getElementById('modelSize');
    const modelDate = document.getElementById('modelDate');

    if (modelInfo) {
      modelInfo.style.display = 'block';
    }

    if (currentModelName) {
      currentModelName.textContent = model.originalName;
    }

    if (modelSize) {
      modelSize.textContent = window.api.formatFileSize(model.convertedSize || model.originalSize);
    }

    if (modelDate) {
      modelDate.textContent = window.api.formatDate(model.uploadedAt);
    }
  }

  /**
   * Очистка текущей модели
   */
  clearCurrentModel() {
    this.currentModelId = null;
    this.setActiveModel(null);
    
    const modelInfo = document.getElementById('modelInfo');
    if (modelInfo) {
      modelInfo.style.display = 'none';
    }

    if (window.viewer3d) {
      window.viewer3d.clearModel();
    }

    // Показываем welcome screen если нет моделей
    if (this.models.length === 0) {
      const welcomeScreen = document.getElementById('welcomeScreen');
      if (welcomeScreen) {
        welcomeScreen.style.display = 'flex';
      }
    }
  }

  /**
   * Обновление счетчика моделей
   */
  updateModelCount() {
    if (this.modelCount) {
      const count = this.models.length;
      const suffix = count === 1 ? 'модель' : (count < 5 ? 'модели' : 'моделей');
      this.modelCount.textContent = `${count} ${suffix}`;
    }
  }

  /**
   * Обновление статистики
   */
  async updateStats() {
    try {
      const response = await window.api.getStats();
      
      if (response.success) {
        const stats = response.stats;
        
        if (this.totalModelsElement) {
          this.totalModelsElement.textContent = stats.totalModels;
        }
        
        if (this.totalSizeElement) {
          this.totalSizeElement.textContent = window.api.formatFileSize(stats.totalConvertedSize);
        }
      }
    } catch (error) {
      console.warn('⚠️ Не удалось обновить статистику:', error);
    }
  }

  /**
   * Показ пустого состояния
   */
  showEmptyState() {
    if (this.emptyState) {
      this.emptyState.style.display = 'flex';
    }
    
    // Показываем welcome screen
    const welcomeScreen = document.getElementById('welcomeScreen');
    if (welcomeScreen && !this.currentModelId) {
      welcomeScreen.style.display = 'flex';
    }
  }

  /**
   * Скрытие пустого состояния
   */
  hideEmptyState() {
    if (this.emptyState) {
      this.emptyState.style.display = 'none';
    }
  }

  /**
   * Переключение боковой панели
   */
  toggleSidebar() {
    if (this.sidebar) {
      if (window.innerWidth <= 768) {
        this.sidebar.classList.toggle('visible');
      } else {
        this.sidebar.classList.toggle('hidden');
      }
    }
  }

  /**
   * Обрезка длинного имени файла
   */
  truncateName(name, maxLength = 35) {
    if (name.length <= maxLength) {
      return name;
    }
    
    const extension = name.split('.').pop();
    const baseName = name.slice(0, name.lastIndexOf('.'));
    const truncated = baseName.slice(0, maxLength - extension.length - 4) + '...';
    
    return `${truncated}.${extension}`;
  }

  /**
   * Получение текущей модели
   */
  getCurrentModel() {
    return this.models.find(model => model.id === this.currentModelId);
  }

  /**
   * Получение всех моделей
   */
  getModels() {
    return this.models;
  }

  /**
   * Поиск модели по ID
   */
  getModelById(modelId) {
    return this.models.find(model => model.id === modelId);
  }
}

// Инициализация при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
  window.modelsManager = new ModelsManager();
});

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModelsManager;
}
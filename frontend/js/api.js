/**
 * API модуль для взаимодействия с бэкендом
 * Обеспечивает связь с сервером на порту 6000
 */

class API {
  constructor() {
    this.baseURL = 'http://localhost:6000/api';
    this.socket = null;
    this.eventListeners = new Map();
    
    this.initializeSocket();
  }

  /**
   * Инициализация WebSocket соединения
   */
  initializeSocket() {
    try {
      this.socket = io('http://localhost:6000');
      
      this.socket.on('connect', () => {
        console.log('✅ WebSocket соединение установлено');
        this.emit('socket-connected');
      });

      this.socket.on('disconnect', () => {
        console.log('🔌 WebSocket соединение разорвано');
        this.emit('socket-disconnected');
      });

      this.socket.on('upload-completed', (data) => {
        console.log('📤 Загрузка завершена:', data);
        this.emit('upload-completed', data);
      });

      this.socket.on('conversion-started', (data) => {
        console.log('🔄 Конвертация начата:', data);
        this.emit('conversion-started', data);
      });

      this.socket.on('conversion-progress', (data) => {
        console.log('⏳ Прогресс конвертации:', data);
        this.emit('conversion-progress', data);
      });

      this.socket.on('conversion-completed', (data) => {
        console.log('✅ Конвертация завершена:', data);
        this.emit('conversion-completed', data);
      });

      this.socket.on('conversion-failed', (data) => {
        console.error('❌ Ошибка конвертации:', data);
        this.emit('conversion-failed', data);
      });

      this.socket.on('model-deleted', (data) => {
        console.log('🗑️ Модель удалена:', data);
        this.emit('model-deleted', data);
      });

    } catch (error) {
      console.error('❌ Ошибка инициализации WebSocket:', error);
    }
  }

  /**
   * Добавление слушателя событий
   */
  on(event, callback) {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event).push(callback);
  }

  /**
   * Удаление слушателя событий
   */
  off(event, callback) {
    if (this.eventListeners.has(event)) {
      const listeners = this.eventListeners.get(event);
      const index = listeners.indexOf(callback);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  /**
   * Вызов событий
   */
  emit(event, data) {
    if (this.eventListeners.has(event)) {
      this.eventListeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Ошибка в слушателе события ${event}:`, error);
        }
      });
    }
  }

  /**
   * Универсальный метод для HTTP запросов
   */
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `HTTP ${response.status}: ${response.statusText}`);
      }

      return data;
    } catch (error) {
      console.error(`API запрос не выполнен ${endpoint}:`, error);
      throw error;
    }
  }

  /**
   * Загрузка файла на сервер
   */
  async uploadFile(file, onProgress = null) {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('model', file);

      const xhr = new XMLHttpRequest();

      // Отслеживание прогресса
      if (onProgress) {
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const percentComplete = (event.loaded / event.total) * 100;
            onProgress(percentComplete);
          }
        });
      }

      xhr.addEventListener('load', () => {
        try {
          const response = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(response);
          } else {
            reject(new Error(response.message || 'Ошибка загрузки файла'));
          }
        } catch (error) {
          reject(new Error('Ошибка парсинга ответа сервера'));
        }
      });

      xhr.addEventListener('error', () => {
        reject(new Error('Ошибка сети при загрузке файла'));
      });

      xhr.addEventListener('abort', () => {
        reject(new Error('Загрузка была прервана'));
      });

      xhr.open('POST', `${this.baseURL}/upload`);
      xhr.send(formData);
    });
  }

  /**
   * Получение списка моделей
   */
  async getModels() {
    return this.request('/models');
  }

  /**
   * Получение информации о конкретной модели
   */
  async getModel(modelId) {
    return this.request(`/models/${modelId}`);
  }

  /**
   * Удаление модели
   */
  async deleteModel(modelId) {
    return this.request(`/models/${modelId}`, {
      method: 'DELETE'
    });
  }

  /**
   * Получение статуса загрузки/конвертации
   */
  async getUploadStatus(modelId) {
    return this.request(`/upload/status/${modelId}`);
  }

  /**
   * Получение статистики
   */
  async getStats() {
    return this.request('/stats');
  }

  /**
   * Получение статуса конвертера
   */
  async getConversionStatus() {
    return this.request('/conversion/status');
  }

  /**
   * Форматирование размера файла
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Байт';
    
    const k = 1024;
    const sizes = ['Байт', 'КБ', 'МБ', 'ГБ', 'ТБ'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  /**
   * Форматирование даты
   */
  formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMs = now - date;
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

    if (diffInDays === 0) {
      return 'Сегодня, ' + date.toLocaleTimeString('ru-RU', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } else if (diffInDays === 1) {
      return 'Вчера, ' + date.toLocaleTimeString('ru-RU', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } else if (diffInDays < 7) {
      return `${diffInDays} дн. назад`;
    } else {
      return date.toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    }
  }

  /**
   * Проверка доступности сервера
   */
  async checkServerHealth() {
    try {
      const response = await fetch(`${this.baseURL.replace('/api', '')}/_health`);
      return response.ok;
    } catch (error) {
      return false;
    }
  }

  /**
   * Закрытие соединений
   */
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.eventListeners.clear();
  }
}

// Создаем глобальный экземпляр API
window.api = new API();

// Экспортируем для использования в модулях
if (typeof module !== 'undefined' && module.exports) {
  module.exports = API;
}
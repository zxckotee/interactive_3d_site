/**
 * API модуль для взаимодействия с бэкендом
 * Простые HTTP запросы без WebSocket
 */

class API {
  constructor() {
    this.baseURL = 'http://localhost:3001/api';
    this.eventListeners = new Map();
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
    if (!this.eventListeners.has(event)) return;
    
    const listeners = this.eventListeners.get(event);
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }

  /**
   * Генерация события
   */
  emit(event, data = null) {
    if (!this.eventListeners.has(event)) return;
    
    this.eventListeners.get(event).forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error('❌ Ошибка в обработчике события:', error);
      }
    });
  }

  /**
   * Базовый метод для HTTP запросов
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
      console.log('📡 API запрос:', url);
      const response = await fetch(url, config);
      
      if (!response.ok) {
        throw new Error(`HTTP ошибка: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      console.log('📡 API ответ:', data);
      return data;
      
    } catch (error) {
      console.error('API запрос не выполнен', endpoint + ':', error);
      throw error;
    }
  }

  /**
   * GET запрос
   */
  async get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  }

  /**
   * POST запрос
   */
  async post(endpoint, data) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  /**
   * DELETE запрос
   */
  async delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  }

  /**
   * Загрузка файла
   */
  async uploadFile(file, onProgress = null) {
    const formData = new FormData();
    formData.append('model', file);

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      
      if (onProgress) {
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const progress = Math.round((event.loaded / event.total) * 100);
            onProgress(progress);
          }
        });
      }

      xhr.addEventListener('load', () => {
        console.log('📤 Ответ загрузки:', xhr.status, xhr.responseText);
        
        if (xhr.status === 200) {
          try {
            const response = JSON.parse(xhr.responseText);
            resolve(response);
          } catch (error) {
            reject(new Error('Ошибка парсинга ответа'));
          }
        } else {
          console.error(`❌ Ошибка сервера: ${xhr.status} - ${xhr.responseText}`);
          reject(new Error(`HTTP ошибка: ${xhr.status}`));
        }
      });

      xhr.addEventListener('error', () => {
        reject(new Error('Ошибка сети'));
      });

      xhr.open('POST', `${this.baseURL}/upload`);
      xhr.send(formData);
    });
  }

  // API методы для моделей

  /**
   * Получение списка моделей
   */
  async getModels() {
    return this.get('/models');
  }

  /**
   * Получение информации о модели
   */
  async getModel(id) {
    return this.get(`/models/${id}`);
  }

  /**
   * Удаление модели
   */
  async deleteModel(id) {
    return this.delete(`/models/${id}`);
  }

  /**
   * Получение статуса конвертации
   */
  async getConversionStatus(id) {
    return this.get(`/upload/status/${id}`);
  }

  /**
   * Проверка соединения с сервером
   */
  async checkConnection() {
    try {
      await this.get('/health');
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Опрос статуса конвертации
   */
  async pollConversionStatus(modelId, onUpdate, maxAttempts = 60) {
    let attempts = 0;
    
    const poll = async () => {
      try {
        const status = await this.getConversionStatus(modelId);
        
        if (onUpdate) {
          onUpdate(status);
        }
        
        // Если конвертация завершена или произошла ошибка
        if (status.model && (status.model.status === 'converted' || status.model.status === 'error')) {
          return status;
        }
        
        // Если достигнуто максимальное количество попыток
        if (attempts >= maxAttempts) {
          throw new Error('Время ожидания конвертации истекло');
        }
        
        // Ждем 2 секунды перед следующим запросом
        setTimeout(() => {
          attempts++;
          poll();
        }, 2000);
        
      } catch (error) {
        console.error('❌ Ошибка опроса статуса конвертации:', error);
        if (onUpdate) {
          onUpdate({ error: error.message });
        }
      }
    };
    
    // Начинаем опрос
    poll();
  }
}

// Экспорт по умолчанию
export default API;
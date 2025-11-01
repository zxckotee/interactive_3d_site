/**
 * Основной модуль приложения
 * Импортирует Three.js и координирует работу всех компонентов
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

// Делаем Three.js глобально доступным для совместимости
window.THREE = THREE;
window.OrbitControls = OrbitControls;
window.FBXLoader = FBXLoader;

// Импортируем модули приложения
import API from './api.js';
import Notifications from './notifications.js';
import Uploader from './uploader.js';
import Viewer3D from './viewer3d.js';
import ModelsManager from './models.js';

class App {
  constructor() {
    this.isInitialized = false;
    this.components = {};
    this.config = {
      backendURL: 'http://localhost:3001',
      frontendURL: 'http://localhost:5000',
      version: '1.0.0'
    };
  }

  /**
   * Инициализация приложения
   */
  async init() {
    try {
      console.log('🚀 Инициализация 3D Model Viewer...');
      
      // Проверяем готовность DOM
      if (document.readyState !== 'complete' && document.readyState !== 'interactive') {
        await this.waitForDOM();
      }

      // Показываем сплэш-экран (если есть)
      this.showSplash();

      // Инициализируем компоненты в правильном порядке
      await this.initializeComponents();

      // Проверяем соединение с сервером
      await this.checkServerConnection();

      // Настраиваем глобальные обработчики
      this.setupGlobalHandlers();

      // Скрываем сплэш-экран
      this.hideSplash();

      this.isInitialized = true;
      console.log('✅ 3D Model Viewer успешно инициализирован');
      
      // Показываем приветственное уведомление
      setTimeout(() => {
        if (window.notifications) {
          window.notifications.info(
            'Добро пожаловать!', 
            'Приложение готово к работе. Загрузите .max файл для начала.',
            6000
          );
        }
      }, 1000);

    } catch (error) {
      console.error('❌ Ошибка инициализации приложения:', error);
      this.handleInitializationError(error);
    }
  }

  /**
   * Ожидание готовности DOM
   */
  waitForDOM() {
    return new Promise(resolve => {
      if (document.readyState === 'complete' || document.readyState === 'interactive') {
        resolve();
      } else {
        document.addEventListener('DOMContentLoaded', resolve);
      }
    });
  }

  /**
   * Показ сплэш-экрана
   */
  showSplash() {
    console.log('💫 Загрузка интерфейса...');
  }

  /**
   * Скрытие сплэш-экрана
   */
  hideSplash() {
    console.log('🎨 Интерфейс готов');
  }

  /**
   * Инициализация компонентов
   */
  async initializeComponents() {
    console.log('🔧 Инициализация компонентов...');

    // Проверяем доступность необходимых библиотек
    if (typeof THREE === 'undefined') {
      throw new Error('Three.js не загружен');
    }

    // Инициализируем компоненты
    this.components.notifications = new Notifications();
    window.notifications = this.components.notifications;

    this.components.api = new API();
    window.api = this.components.api;

    this.components.viewer3d = new Viewer3D();
    window.viewer3d = this.components.viewer3d;

    this.components.uploader = new Uploader();
    window.uploader = this.components.uploader;

    this.components.models = new ModelsManager();
    window.modelsManager = this.components.models;

    console.log('✅ Все компоненты инициализированы');
  }

  /**
   * Проверка соединения с сервером
   */
  async checkServerConnection() {
    if (!this.components.api) {
      throw new Error('API компонент не инициализирован');
    }

    try {
      // Пробуем получить список моделей для проверки соединения
      await this.components.api.getModels();
      console.log('✅ Соединение с сервером установлено');
    } catch (error) {
      console.warn('⚠️ Нет соединения с сервером. Некоторые функции могут быть недоступны.');
    }
  }

  /**
   * Настройка глобальных обработчиков
   */
  setupGlobalHandlers() {
    // Обработчик ошибок окна
    window.addEventListener('error', this.handleGlobalError.bind(this));
    window.addEventListener('unhandledrejection', this.handleUnhandledRejection.bind(this));

    // Обработчик изменения размера окна
    window.addEventListener('resize', this.handleResize.bind(this));

    // Настройка кнопок интерфейса
    this.setupUIHandlers();

    console.log('🔧 Глобальные обработчики настроены');
  }

  /**
   * Настройка обработчиков UI
   */
  setupUIHandlers() {
    // Кнопка переключения панели
    const togglePanelBtn = document.getElementById('togglePanel');
    if (togglePanelBtn) {
      togglePanelBtn.addEventListener('click', () => {
        const sidebar = document.getElementById('sidebar');
        if (sidebar) {
          sidebar.classList.toggle('hidden');
          console.log('🔄 Панель переключена');
        }
      });
    }

    // Кнопки загрузки модели (основная и приветственная)
    const uploadBtn = document.getElementById('uploadBtn');
    const welcomeUploadBtn = document.getElementById('welcomeUploadBtn');
    
    if (uploadBtn) {
      uploadBtn.addEventListener('click', () => {
        if (this.components.uploader) {
          this.components.uploader.openModal();
        }
      });
    }

    if (welcomeUploadBtn) {
      welcomeUploadBtn.addEventListener('click', () => {
        if (this.components.uploader) {
          this.components.uploader.openModal();
        }
      });
    }

    console.log('🎮 Обработчики UI настроены');
  }

  /**
   * Обработчик изменения размера окна
   */
  handleResize() {
    if (this.components.viewer3d && this.components.viewer3d.isInitialized) {
      this.components.viewer3d.handleResize();
    }
  }

  /**
   * Обработчик глобальных ошибок
   */
  handleGlobalError(event) {
    console.error('🌐 Глобальная ошибка:', event.error);
    
    if (this.components.notifications) {
      this.components.notifications.error(
        'Произошла ошибка', 
        'Обновите страницу и попробуйте снова'
      );
    }
  }

  /**
   * Обработчик необработанных промисов
   */
  handleUnhandledRejection(event) {
    console.error('🌐 Необработанный промис:', event.reason);
    
    if (this.components.notifications) {
      this.components.notifications.error(
        'Системная ошибка', 
        'Проверьте подключение к серверу'
      );
    }
  }

  /**
   * Обработка ошибок инициализации
   */
  handleInitializationError(error) {
    console.error('💥 Критическая ошибка инициализации:', error);

    // Показываем пользователю сообщение об ошибке
    const container = document.getElementById('scene-container') || document.body;
    
    container.innerHTML = `
      <div style="
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 100vh;
        text-align: center;
        padding: 20px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      ">
        <div style="
          background: rgba(255, 255, 255, 0.1);
          padding: 40px;
          border-radius: 20px;
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.2);
          max-width: 500px;
        ">
          <div style="font-size: 64px; margin-bottom: 20px;">⚠️</div>
          <h1 style="margin: 0 0 20px 0; font-size: 28px;">Ошибка инициализации</h1>
          <p style="margin: 0 0 30px 0; font-size: 16px; line-height: 1.6; opacity: 0.9;">
            Не удалось запустить 3D Model Viewer.<br>
            Пожалуйста, перезагрузите страницу.
          </p>
          <button onclick="window.location.reload()" style="
            background: rgba(255, 255, 255, 0.2);
            color: white;
            border: 1px solid rgba(255, 255, 255, 0.3);
            padding: 12px 24px;
            border-radius: 8px;
            cursor: pointer;
            font-size: 16px;
            transition: all 0.3s ease;
          " onmouseover="this.style.background='rgba(255, 255, 255, 0.3)'" 
             onmouseout="this.style.background='rgba(255, 255, 255, 0.2)'">
            🔄 Перезагрузить
          </button>
          <details style="margin-top: 30px; text-align: left;">
            <summary style="cursor: pointer; font-size: 14px; opacity: 0.8;">Техническая информация</summary>
            <pre style="
              margin: 10px 0 0 0;
              padding: 10px;
              background: rgba(0, 0, 0, 0.3);
              border-radius: 5px;
              font-size: 12px;
              overflow: auto;
              white-space: pre-wrap;
            ">${error.stack || error.message}</pre>
          </details>
        </div>
      </div>
    `;
  }

  /**
   * Получение информации о приложении
   */
  getInfo() {
    return {
      version: this.config.version,
      isInitialized: this.isInitialized,
      components: Object.keys(this.components),
      config: { ...this.config }
    };
  }
}

// Создаем экземпляр приложения и делаем глобально доступным
window.app = new App();

// Выводим информацию о версии
console.log(`3D Model Viewer v${window.app.config.version}`);
console.log('Готов к загрузке и просмотру 3D моделей!');

// Инициализируем приложение при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
  window.app.init();
});

// Экспортируем класс для модульного использования
export default App;
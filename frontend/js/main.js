/**
 * Основной модуль приложения
 * Координирует работу всех компонентов
 */

class App {
  constructor() {
    this.isInitialized = false;
    this.components = {};
    this.config = {
      backendURL: 'http://localhost:6000',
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
    // Можно добавить сплэш-экран если нужен
    console.log('💫 Загрузка интерфейса...');
  }

  /**
   * Скрытие сплэш-экрана
   */
  hideSplash() {
    // Скрытие сплэш-экрана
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

    if (typeof io === 'undefined') {
      throw new Error('Socket.IO не загружен');
    }

    // Компоненты инициализируются автоматически через DOMContentLoaded
    // Ожидаем их готовности
    await this.waitForComponents();

    console.log('✅ Все компоненты инициализированы');
  }

  /**
   * Ожидание готовности компонентов
   */
  async waitForComponents() {
    const maxAttempts = 50;
    let attempts = 0;

    while (attempts < maxAttempts) {
      if (
        window.api && 
        window.notifications && 
        window.viewer3d && 
        window.modelsManager && 
        window.uploader
      ) {
        // Дополнительная проверка инициализации 3D просмотрщика
        if (window.viewer3d.isReady()) {
          return;
        }
      }

      await new Promise(resolve => setTimeout(resolve, 100));
      attempts++;
    }

    throw new Error('Не удалось дождаться инициализации всех компонентов');
  }

  /**
   * Проверка соединения с сервером
   */
  async checkServerConnection() {
    if (!window.api) {
      throw new Error('API модуль не инициализирован');
    }

    try {
      console.log('🌐 Проверка соединения с сервером...');
      
      // Пытаемся получить список моделей
      const response = await window.api.getModels();
      
      if (response.success !== undefined) {
        console.log('✅ Соединение с сервером установлено');
        return true;
      }
    } catch (error) {
      console.warn('⚠️ Проблемы с соединением с сервером:', error);
      
      if (window.notifications) {
        window.notifications.warning(
          'Проблемы с соединением',
          'Проверьте, что бэкенд сервер запущен на порту 6000',
          8000
        );
      }
      
      // Не критическая ошибка, продолжаем работу
      return false;
    }
  }

  /**
   * Настройка глобальных обработчиков
   */
  setupGlobalHandlers() {
    // Обработка ошибок JavaScript
    window.addEventListener('error', (event) => {
      console.error('💥 Глобальная ошибка JavaScript:', event.error);
      this.handleGlobalError(event.error);
    });

    // Обработка необработанных промисов
    window.addEventListener('unhandledrejection', (event) => {
      console.error('💥 Необработанный промис:', event.reason);
      event.preventDefault();
      this.handleGlobalError(event.reason);
    });

    // Обработка видимости страницы
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        console.log('📱 Приложение скрыто');
      } else {
        console.log('📱 Приложение активно');
        // Можно обновить данные при возврате
        if (window.modelsManager) {
          window.modelsManager.loadModels();
        }
      }
    });

    // Обработка горячих клавиш
    this.setupKeyboardShortcuts();

    // Предотвращение случайного обновления страницы при загрузке
    window.addEventListener('beforeunload', (event) => {
      if (window.uploader && window.uploader.isCurrentlyUploading()) {
        event.preventDefault();
        event.returnValue = 'Идет загрузка файла. Вы уверены, что хотите покинуть страницу?';
        return event.returnValue;
      }
    });

    console.log('⌨️ Глобальные обработчики настроены');
  }

  /**
   * Настройка горячих клавиш
   */
  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (event) => {
      // Не обрабатываем, если фокус в поле ввода
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
        return;
      }

      // Ctrl/Cmd + O - Открыть файл
      if ((event.ctrlKey || event.metaKey) && event.key === 'o') {
        event.preventDefault();
        if (window.uploader) {
          window.uploader.openModal();
        }
      }

      // R - Сброс камеры
      if (event.key === 'r' || event.key === 'R') {
        if (window.viewer3d) {
          window.viewer3d.resetCamera();
        }
      }

      // G - Переключение сетки
      if (event.key === 'g' || event.key === 'G') {
        if (window.viewer3d) {
          window.viewer3d.toggleGrid();
        }
      }

      // W - Переключение каркаса
      if (event.key === 'w' || event.key === 'W') {
        if (window.viewer3d) {
          window.viewer3d.toggleWireframe();
        }
      }

      // Escape - Закрыть модалы
      if (event.key === 'Escape') {
        const visibleModal = document.querySelector('.modal.visible');
        if (visibleModal && window.uploader) {
          window.uploader.closeModal();
        }
      }
    });
  }

  /**
   * Обработка ошибок инициализации
   */
  handleInitializationError(error) {
    console.error('💥 Критическая ошибка инициализации:', error);
    
    // Показываем экран ошибки
    document.body.innerHTML = `
      <div style="
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100vh;
        background: #f8f9fa;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        text-align: center;
        padding: 20px;
      ">
        <div style="max-width: 500px;">
          <h1 style="color: #dc3545; margin-bottom: 16px;">
            ⚠️ Ошибка загрузки приложения
          </h1>
          <p style="color: #6c757d; margin-bottom: 24px; line-height: 1.5;">
            Произошла ошибка при инициализации 3D Model Viewer. 
            Проверьте консоль браузера для получения подробной информации.
          </p>
          <p style="color: #6c757d; font-size: 14px; font-family: monospace; background: #f8f9fa; padding: 12px; border-radius: 4px; border-left: 3px solid #dc3545;">
            ${error.message}
          </p>
          <button 
            onclick="location.reload()" 
            style="
              background: #007bff;
              color: white;
              border: none;
              padding: 12px 24px;
              border-radius: 4px;
              cursor: pointer;
              font-size: 14px;
              margin-top: 16px;
            "
          >
            Перезагрузить страницу
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Обработка глобальных ошибок
   */
  handleGlobalError(error) {
    // Логируем ошибку
    console.error('💥 Глобальная ошибка приложения:', error);

    // Показываем пользователю уведомление
    if (window.notifications) {
      window.notifications.error(
        'Произошла ошибка',
        'Что-то пошло не так. Проверьте консоль браузера.',
        5000
      );
    }

    // Можно отправить ошибку в систему аналитики
    this.reportError(error);
  }

  /**
   * Отправка ошибки в систему аналитики (заглушка)
   */
  reportError(error) {
    // Здесь можно интегрировать Sentry, LogRocket или другую систему
    console.log('📊 Отправка ошибки в аналитику:', error);
  }

  /**
   * Получение информации о приложении
   */
  getAppInfo() {
    return {
      name: '3D Model Viewer',
      version: this.config.version,
      isInitialized: this.isInitialized,
      components: {
        api: !!window.api,
        notifications: !!window.notifications,
        viewer3d: !!window.viewer3d && window.viewer3d.isReady(),
        modelsManager: !!window.modelsManager,
        uploader: !!window.uploader
      },
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Выключение приложения
   */
  shutdown() {
    console.log('🔄 Завершение работы приложения...');

    // Отключение компонентов
    if (window.viewer3d) {
      window.viewer3d.dispose();
    }

    if (window.api) {
      window.api.disconnect();
    }

    if (window.notifications) {
      window.notifications.dispose();
    }

    this.isInitialized = false;
    console.log('✅ Приложение завершено');
  }

  /**
   * Проверка готовности приложения
   */
  isReady() {
    return this.isInitialized;
  }
}

// Создаем глобальный экземпляр приложения
const app = new App();

// Инициализируем при загрузке DOM
if (document.readyState === 'complete' || document.readyState === 'interactive') {
  app.init();
} else {
  document.addEventListener('DOMContentLoaded', () => app.init());
}

// Экспортируем для глобального доступа
window.app = app;

// Экспорт для модулей
if (typeof module !== 'undefined' && module.exports) {
  module.exports = App;
}

// Информация о приложении в консоли
console.log('%c3D Model Viewer v1.0.0', 'color: #007bff; font-size: 18px; font-weight: bold;');
console.log('%cГотов к загрузке и просмотру 3D моделей!', 'color: #28a745; font-size: 14px;');
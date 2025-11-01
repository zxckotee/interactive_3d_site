/**
 * Система уведомлений
 * Обеспечивает показ различных типов уведомлений пользователю
 */

class Notifications {
  constructor() {
    this.container = null;
    this.notifications = new Map();
    this.defaultDuration = 5000;
    this.maxNotifications = 5;
    
    this.init();
  }

  /**
   * Инициализация системы уведомлений
   */
  init() {
    // Создаем или находим контейнер для уведомлений
    this.container = document.getElementById('notifications');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'notifications';
      this.container.className = 'notifications';
      document.body.appendChild(this.container);
    }

    // Добавляем стили, если их нет
    this.addStyles();
    
    console.log('📢 Система уведомлений инициализирована');
  }

  /**
   * Добавление стилей для уведомлений
   */
  addStyles() {
    if (document.getElementById('notifications-styles')) return;

    const styles = document.createElement('style');
    styles.id = 'notifications-styles';
    styles.textContent = `
      .notifications {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        pointer-events: none;
      }

      .notification {
        background: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        margin-bottom: 10px;
        padding: 16px;
        width: 320px;
        pointer-events: auto;
        transform: translateX(100%);
        transition: transform 0.3s ease, opacity 0.3s ease;
        border-left: 4px solid #007bff;
      }

      .notification.show {
        transform: translateX(0);
        opacity: 1;
      }

      .notification.success {
        border-left-color: #28a745;
      }

      .notification.error {
        border-left-color: #dc3545;
      }

      .notification.warning {
        border-left-color: #ffc107;
      }

      .notification.info {
        border-left-color: #17a2b8;
      }

      .notification-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
      }

      .notification-title {
        font-weight: 600;
        font-size: 14px;
        color: #333;
        margin: 0;
      }

      .notification-close {
        background: none;
        border: none;
        cursor: pointer;
        color: #666;
        font-size: 18px;
        padding: 0;
        width: 20px;
        height: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .notification-close:hover {
        color: #333;
      }

      .notification-message {
        font-size: 13px;
        color: #666;
        line-height: 1.4;
        margin: 0;
      }

      .notification-progress {
        height: 2px;
        background: rgba(0, 0, 0, 0.1);
        border-radius: 1px;
        margin-top: 12px;
        overflow: hidden;
      }

      .notification-progress-bar {
        height: 100%;
        background: currentColor;
        width: 0%;
        transition: width 0.1s ease;
      }

      @media (max-width: 480px) {
        .notifications {
          top: 10px;
          right: 10px;
          left: 10px;
        }

        .notification {
          width: auto;
        }
      }
    `;
    
    document.head.appendChild(styles);
  }

  /**
   * Показ уведомления
   */
  show(title, message = '', type = 'info', duration = null, showProgress = false) {
    try {
      const id = this._generateId();
      const notification = this._createNotification(id, title, message, type, duration, showProgress);
      
      // Ограничиваем количество уведомлений
      this._enforceMaxNotifications();
      
      // Добавляем в контейнер
      this.container.appendChild(notification);
      this.notifications.set(id, {
        element: notification,
        timer: null,
        type,
        duration: duration || this.defaultDuration
      });

      // Анимация появления
      requestAnimationFrame(() => {
        notification.classList.add('show');
      });

      // Автоматическое скрытие
      if (duration !== 0) {
        this._setAutoHide(id, duration || this.defaultDuration, showProgress);
      }

      console.log('📢 Показано уведомление (' + type + '):', title);
      return id;
      
    } catch (error) {
      console.error('❌ Ошибка показа уведомления:', error);
      return null;
    }
  }

  /**
   * Создание элемента уведомления
   */
  _createNotification(id, title, message, type, duration, showProgress) {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.dataset.id = id;

    const header = document.createElement('div');
    header.className = 'notification-header';

    const titleEl = document.createElement('h4');
    titleEl.className = 'notification-title';
    titleEl.textContent = title;

    const closeBtn = document.createElement('button');
    closeBtn.className = 'notification-close';
    closeBtn.innerHTML = '×';
    closeBtn.onclick = () => this.hide(id);

    header.appendChild(titleEl);
    header.appendChild(closeBtn);
    notification.appendChild(header);

    if (message) {
      const messageEl = document.createElement('p');
      messageEl.className = 'notification-message';
      messageEl.textContent = message;
      notification.appendChild(messageEl);
    }

    if (showProgress && duration > 0) {
      const progress = document.createElement('div');
      progress.className = 'notification-progress';
      
      const progressBar = document.createElement('div');
      progressBar.className = 'notification-progress-bar';
      
      progress.appendChild(progressBar);
      notification.appendChild(progress);
    }

    return notification;
  }

  /**
   * Автоматическое скрытие с прогрессом
   */
  _setAutoHide(id, duration, showProgress) {
    const notificationData = this.notifications.get(id);
    if (!notificationData) return;

    const { element } = notificationData;
    const progressBar = element.querySelector('.notification-progress-bar');

    if (showProgress && progressBar) {
      let startTime = Date.now();
      const updateProgress = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min((elapsed / duration) * 100, 100);
        
        progressBar.style.width = progress + '%';
        
        if (progress < 100) {
          requestAnimationFrame(updateProgress);
        }
      };
      updateProgress();
    }

    notificationData.timer = setTimeout(() => {
      this.hide(id);
    }, duration);
  }

  /**
   * Скрытие уведомления
   */
  hide(id) {
    const notificationData = this.notifications.get(id);
    if (!notificationData) return;

    const { element, timer } = notificationData;

    // Отменяем таймер
    if (timer) {
      clearTimeout(timer);
    }

    // Анимация скрытия
    element.classList.remove('show');
    
    setTimeout(() => {
      if (element.parentNode) {
        element.parentNode.removeChild(element);
      }
      this.notifications.delete(id);
    }, 300);

    return true;
  }

  /**
   * Ограничение количества уведомлений
   */
  _enforceMaxNotifications() {
    if (this.notifications.size >= this.maxNotifications) {
      const oldestId = this.notifications.keys().next().value;
      this.hide(oldestId);
    }
  }

  /**
   * Генерация уникального ID
   */
  _generateId() {
    return 'notification_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // Методы для различных типов уведомлений

  /**
   * Информационное уведомление
   */
  info(title, message = '', duration = null) {
    return this.show(title, message, 'info', duration);
  }

  /**
   * Уведомление об успехе
   */
  success(title, message = '', duration = null) {
    return this.show(title, message, 'success', duration);
  }

  /**
   * Предупреждение
   */
  warning(title, message = '', duration = null) {
    return this.show(title, message, 'warning', duration);
  }

  /**
   * Ошибка
   */
  error(title, message = '', duration = null) {
    return this.show(title, message, 'error', duration || 0); // Ошибки не исчезают автоматически
  }

  /**
   * Уведомление с прогрессом
   */
  progress(title, message = '', duration = 10000) {
    return this.show(title, message, 'info', duration, true);
  }

  /**
   * Очистка всех уведомлений
   */
  clear() {
    for (const id of this.notifications.keys()) {
      this.hide(id);
    }
  }

  /**
   * Получение количества активных уведомлений
   */
  count() {
    return this.notifications.size;
  }
}

// Экспорт по умолчанию
export default Notifications;
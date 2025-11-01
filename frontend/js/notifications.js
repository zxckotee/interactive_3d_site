/**
 * Система уведомлений
 * Управляет показом toast-уведомлений
 */

class NotificationSystem {
  constructor() {
    this.container = null;
    this.notifications = new Map();
    this.nextId = 1;
    
    this.init();
  }

  /**
   * Инициализация системы уведомлений
   */
  init() {
    this.container = document.getElementById('notifications');
    if (!this.container) {
      console.warn('⚠️ Контейнер уведомлений не найден');
      return;
    }
    
    console.log('📢 Система уведомлений инициализирована');
  }

  /**
   * Показ уведомления
   */
  show(type = 'info', title = '', message = '', duration = 5000) {
    if (!this.container) {
      console.error('❌ Система уведомлений не инициализирована');
      return null;
    }

    const id = this.nextId++;
    const notification = this.createNotification(id, type, title, message);
    
    this.notifications.set(id, notification);
    this.container.appendChild(notification);
    
    // Анимация появления
    setTimeout(() => {
      notification.classList.add('visible');
    }, 100);
    
    // Автоматическое скрытие
    if (duration > 0) {
      setTimeout(() => {
        this.hide(id);
      }, duration);
    }
    
    console.log(`📢 Показано уведомление (${type}): ${title}`);
    return id;
  }

  /**
   * Создание элемента уведомления
   */
  createNotification(id, type, title, message) {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.dataset.notificationId = id;
    
    const icon = this.getIcon(type);
    
    notification.innerHTML = `
      <div class="notification-icon">
        ${icon}
      </div>
      <div class="notification-content">
        <div class="notification-title">${title}</div>
        <div class="notification-message">${message}</div>
      </div>
      <button class="notification-close" data-close="${id}">
        <svg width="16" height="16" viewBox="0 0 24 24">
          <path fill="currentColor" d="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"/>
        </svg>
      </button>
    `;
    
    // Обработчик закрытия
    const closeBtn = notification.querySelector('.notification-close');
    closeBtn?.addEventListener('click', () => {
      this.hide(id);
    });
    
    return notification;
  }

  /**
   * Получение иконки для типа уведомления
   */
  getIcon(type) {
    const icons = {
      success: `
        <svg width="20" height="20" viewBox="0 0 24 24">
          <path fill="currentColor" d="M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M11,16.5L18,9.5L16.59,8.09L11,13.67L7.91,10.59L6.5,12L11,16.5Z"/>
        </svg>
      `,
      error: `
        <svg width="20" height="20" viewBox="0 0 24 24">
          <path fill="currentColor" d="M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M12,7A2,2 0 0,0 10,9V15A2,2 0 0,0 12,17A2,2 0 0,0 14,15V9A2,2 0 0,0 12,7M12,19A1.5,1.5 0 0,0 13.5,17.5A1.5,1.5 0 0,0 12,16A1.5,1.5 0 0,0 10.5,17.5A1.5,1.5 0 0,0 12,19Z"/>
        </svg>
      `,
      warning: `
        <svg width="20" height="20" viewBox="0 0 24 24">
          <path fill="currentColor" d="M13,14H11V10H13M13,18H11V16H13M1,21H23L12,2L1,21Z"/>
        </svg>
      `,
      info: `
        <svg width="20" height="20" viewBox="0 0 24 24">
          <path fill="currentColor" d="M13,9H11V7H13M13,17H11V11H13M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2Z"/>
        </svg>
      `
    };
    
    return icons[type] || icons.info;
  }

  /**
   * Скрытие уведомления
   */
  hide(id) {
    const notification = this.notifications.get(id);
    if (!notification) {
      return;
    }
    
    notification.classList.remove('visible');
    
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
      this.notifications.delete(id);
    }, 300);
  }

  /**
   * Скрытие всех уведомлений
   */
  hideAll() {
    this.notifications.forEach((notification, id) => {
      this.hide(id);
    });
  }

  /**
   * Быстрые методы для разных типов уведомлений
   */
  success(title, message, duration = 4000) {
    return this.show('success', title, message, duration);
  }

  error(title, message, duration = 6000) {
    return this.show('error', title, message, duration);
  }

  warning(title, message, duration = 5000) {
    return this.show('warning', title, message, duration);
  }

  info(title, message, duration = 4000) {
    return this.show('info', title, message, duration);
  }

  /**
   * Подсчет активных уведомлений
   */
  getActiveCount() {
    return this.notifications.size;
  }

  /**
   * Очистка системы уведомлений
   */
  dispose() {
    this.hideAll();
    this.notifications.clear();
    this.nextId = 1;
    console.log('🗑️ Система уведомлений очищена');
  }
}

// Инициализация при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
  window.notifications = new NotificationSystem();
});

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
  module.exports = NotificationSystem;
}
/**
 * Browser Push Notifications Utility
 */

export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  requireInteraction?: boolean;
}

class NotificationManager {
  private permission: NotificationPermission = 'default';

  constructor() {
    this.permission = Notification.permission;
  }

  /**
   * Request permission for notifications
   */
  async requestPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      console.warn('This browser does not support notifications');
      return 'denied';
    }

    if (this.permission === 'granted') {
      return 'granted';
    }

    if (this.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      this.permission = permission;
      return permission;
    }

    return this.permission;
  }

  /**
   * Show a notification
   */
  async showNotification(options: NotificationOptions): Promise<boolean> {
    const permission = await this.requestPermission();
    
    if (permission !== 'granted') {
      console.warn('Notification permission not granted');
      return false;
    }

    try {
      const notification = new Notification(options.title, {
        body: options.body,
        icon: options.icon || '/weather-icon.png',
        badge: options.badge || '/weather-badge.png',
        tag: options.tag || 'weather-app',
        requireInteraction: options.requireInteraction || false,
      });

      // Auto-close after 5 seconds if not requiring interaction
      if (!options.requireInteraction) {
        setTimeout(() => {
          notification.close();
        }, 5000);
      }

      return true;
    } catch (error) {
      console.error('Failed to show notification:', error);
      return false;
    }
  }

  /**
   * Show weather alert notification
   */
  async showWeatherAlert(cityName: string, alertType: string, message: string): Promise<boolean> {
    return this.showNotification({
      title: `🌦️ Alerte Météo - ${cityName}`,
      body: `${alertType}: ${message}`,
      tag: 'weather-alert',
      requireInteraction: true,
    });
  }

  /**
   * Show weather update notification
   */
  async showWeatherUpdate(cityName: string, temperature: number, conditions: string): Promise<boolean> {
    return this.showNotification({
      title: `🌤️ Météo - ${cityName}`,
      body: `${temperature}°C - ${conditions}`,
      tag: 'weather-update',
      requireInteraction: false,
    });
  }

  /**
   * Check if notifications are supported
   */
  isSupported(): boolean {
    return 'Notification' in window;
  }

  /**
   * Get current permission status
   */
  getPermission(): NotificationPermission {
    return this.permission;
  }
}

// Export singleton instance
export const notificationManager = new NotificationManager();

// Utility functions
export const requestNotificationPermission = () => notificationManager.requestPermission();
export const showNotification = (options: NotificationOptions) => notificationManager.showNotification(options);
export const showWeatherAlert = (cityName: string, alertType: string, message: string) => 
  notificationManager.showWeatherAlert(cityName, alertType, message);
export const showWeatherUpdate = (cityName: string, temperature: number, conditions: string) => 
  notificationManager.showWeatherUpdate(cityName, temperature, conditions);
export const isNotificationSupported = () => notificationManager.isSupported();
export const getNotificationPermission = () => notificationManager.getPermission();

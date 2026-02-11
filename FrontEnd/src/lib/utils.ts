import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Theme Types
export type ThemeOption = 'default' | 'blue' | 'green' | 'red' | 'yellow' | 'pink' | 'orange' | 'teal';

// Theme Configuration - Only override specific variables, keep original design
export const themeConfig: Record<ThemeOption, { cssVars: Record<string, string> }> = {
  default: {
    cssVars: {
      // Keep original Nexora design system
      '--primary': '215 100% 60%',
      '--secondary': '270 80% 60%',
      '--accent': '330 85% 65%',
      '--ring': '215 100% 60%',
    }
  },
  blue: {
    cssVars: {
      '--primary': '221.2 83.2% 53.3%',
      '--secondary': '210 100% 50%',
      '--accent': '190 95% 55%',
      '--ring': '221.2 83.2% 53.3%',
    }
  },
  green: {
    cssVars: {
      '--primary': '142.1 76.2% 36.3%',
      '--secondary': '160 84% 39%',
      '--accent': '174 75% 39%',
      '--ring': '142.1 76.2% 36.3%',
    }
  },
  red: {
    cssVars: {
      '--primary': '0 84.2% 60.2%',
      '--secondary': '0 72% 51%',
      '--accent': '10 80% 55%',
      '--ring': '0 84.2% 60.2%',
    }
  },
  yellow: {
    cssVars: {
      '--primary': '47.9 95.8% 53.1%',
      '--secondary': '45 93% 47%',
      '--accent': '35 92% 53%',
      '--ring': '47.9 95.8% 53.1%',
    }
  },
  pink: {
    cssVars: {
      '--primary': '336.2 85.5% 57.8%',
      '--secondary': '330 81% 60%',
      '--accent': '320 70% 55%',
      '--ring': '336.2 85.5% 57.8%',
    }
  },
  orange: {
    cssVars: {
      '--primary': '24.6 95% 53.1%',
      '--secondary': '20 90% 48%',
      '--accent': '15 85% 50%',
      '--ring': '24.6 95% 53.1%',
    }
  },
  teal: {
    cssVars: {
      '--primary': '173.4 80.4% 40%',
      '--secondary': '162 73% 46%',
      '--accent': '172 66% 50%',
      '--ring': '173.4 80.4% 40%',
    }
  },
};

// Theme display data (for dropdown)
export const themeDisplayData: Record<ThemeOption, { label: string; color: string }> = {
  default: { label: 'Nexora Default', color: 'bg-gradient-to-r from-purple-500 to-pink-500' },
  blue: { label: 'Ocean Blue', color: 'bg-gradient-to-r from-blue-500 to-cyan-500' },
  green: { label: 'Forest Green', color: 'bg-gradient-to-r from-green-500 to-emerald-500' },
  red: { label: 'Crimson Red', color: 'bg-gradient-to-r from-red-500 to-rose-500' },
  yellow: { label: 'Sunset Yellow', color: 'bg-gradient-to-r from-yellow-400 to-orange-400' },
  pink: { label: 'Blush Pink', color: 'bg-gradient-to-r from-pink-400 to-fuchsia-500' },
  orange: { label: 'Fiery Orange', color: 'bg-gradient-to-r from-orange-400 to-red-400' },
  teal: { label: 'Aqua Teal', color: 'bg-gradient-to-r from-teal-400 to-cyan-400' },
};

// App Configuration Utilities
export const getAppConfig = () => {
  const appConfig = localStorage.getItem('app_configuration');
  if (appConfig) {
    return JSON.parse(appConfig);
  }
  return {
    AUTO_LOGOUT_MINUTES: '120',
    MAX_FILE_UPLOAD_MB: '10',
    EMAIL_NOTIFICATIONS_ENABLED: 'true',
    THEME: 'default',
  };
};

export const getMaxFileSize = (): number => {
  const config = getAppConfig();
  const maxMB = parseInt(config.MAX_FILE_UPLOAD_MB) || 10;
  return maxMB * 1024 * 1024;
};

export const getMaxFileSizeMB = (): number => {
  const config = getAppConfig();
  return parseInt(config.MAX_FILE_UPLOAD_MB) || 10;
};

export const validateFileSize = (file: File): { valid: boolean; error?: string } => {
  const maxSize = getMaxFileSize();
  const maxSizeMB = getMaxFileSizeMB();
  
  if (file.size > maxSize) {
    return {
      valid: false,
      error: `File "${file.name}" is too large. Maximum allowed size is ${maxSizeMB} MB.`
    };
  }
  
  return { valid: true };
};

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export const shouldSendEmail = (): boolean => {
  const appConfig = getAppConfig();
  if (appConfig.EMAIL_NOTIFICATIONS_ENABLED === 'false') {
    return false;
  }

  const userPrefs = localStorage.getItem('user_preferences');
  if (userPrefs) {
    const preferences = JSON.parse(userPrefs);
    return preferences.emailNotifications !== false;
  }

  return true;
};

export const shouldSendProjectUpdates = (): boolean => {
  if (!shouldSendEmail()) return false;

  const userPrefs = localStorage.getItem('user_preferences');
  if (userPrefs) {
    const preferences = JSON.parse(userPrefs);
    return preferences.projectUpdates !== false;
  }

  return true;
};

export const getNotificationStatus = () => {
  const appConfig = getAppConfig();
  const userPrefs = localStorage.getItem('user_preferences');
  
  const globalEnabled = appConfig.EMAIL_NOTIFICATIONS_ENABLED !== 'false';
  const userEnabled = userPrefs ? 
    JSON.parse(userPrefs).emailNotifications !== false : true;

  return {
    globalEnabled,
    userEnabled,
    canSendEmails: globalEnabled && userEnabled
  };
};

export const getAppName = (): string => {
  const config = getAppConfig();
  return config.APP_NAME || 'Nexora';
};

export const getSupportEmail = (): string => {
  const config = getAppConfig();
  return config.SUPPORT_EMAIL || 'support@nexora.com';
};

export const getAutoLogoutMinutes = (): number => {
  const config = getAppConfig();
  return parseInt(config.AUTO_LOGOUT_MINUTES) || 120;
};

export const getAutoLogoutTimeout = (): number => {
  const minutes = getAutoLogoutMinutes();
  return minutes * 60 * 1000;
};

export const getCurrentTheme = (): ThemeOption => {
  const config = getAppConfig();
  return config.THEME || 'default';
};

export const getThemeName = (): string => {
  const theme = getCurrentTheme();
  return themeDisplayData[theme].label;
};

/**
 * Applies theme to the entire application using CSS Variables
 * Only overrides specific colors, preserves original design system
 */
export const applyTheme = () => {
  const theme = getCurrentTheme();
  const themeVars = themeConfig[theme]?.cssVars || themeConfig.default.cssVars;
  
  // Apply CSS variables to root element
  const root = document.documentElement;
  
  Object.entries(themeVars).forEach(([property, value]) => {
    root.style.setProperty(property, value);
  });
  
  console.log('✅ Theme applied:', theme, themeVars);
};

/**
 * Resets to original Nexora design system
 */
export const resetToDefaultTheme = () => {
  const root = document.documentElement;
  
  // Reset to original Nexora colors
  const originalVars = {
    '--primary': '215 100% 60%',
    '--secondary': '270 80% 60%',
    '--accent': '330 85% 65%',
    '--ring': '215 100% 60%',
  };
  
  Object.entries(originalVars).forEach(([property, value]) => {
    root.style.setProperty(property, value);
  });
  
  console.log('✅ Reset to default Nexora theme');
};

/**
 * Applies all admin settings system-wide
 */
export const applyAdminSettings = () => {
  const config = getAppConfig();
  
  // Apply App Name
  if (config.APP_NAME) {
    document.title = `${config.APP_NAME} - Dashboard`;
  }
  
  // Apply Theme
  applyTheme();
  
  // Set global variables for other components to use
  window.APP_NAME = config.APP_NAME || 'Nexora';
  window.SUPPORT_EMAIL = config.SUPPORT_EMAIL || 'support@nexora.com';
  window.AUTO_LOGOUT_MINUTES = parseInt(config.AUTO_LOGOUT_MINUTES) || 120;
  window.MAX_FILE_UPLOAD_MB = parseInt(config.MAX_FILE_UPLOAD_MB) || 10;
  window.APP_THEME = config.THEME || 'default';
};

/**
 * Initialize settings on app startup
 */
export const initializeAppSettings = () => {
  applyAdminSettings();
};
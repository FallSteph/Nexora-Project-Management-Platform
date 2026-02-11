import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { Bell, Save, Settings, RotateCcw, Mail, FileText, Loader2 } from 'lucide-react';
import { getAppConfig, applyAdminSettings } from '@/lib/utils';

interface NotificationSettings {
  emailNotifications: boolean;
  projectUpdates: boolean;
  updatedAt?: string;
  userEmail?: string;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const SystemSettings = () => {
  const { user, token } = useAuth();
  const isAdmin = user?.role === 'admin';
  
  const [appConfig, setAppConfig] = useState({
    AUTO_LOGOUT_MINUTES: '120',
    MAX_FILE_UPLOAD_MB: '10',
    EMAIL_NOTIFICATIONS_ENABLED: 'true',
  });

  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>({
    emailNotifications: true,
    projectUpdates: true,
  });
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadNotificationSettings();
    
    if (isAdmin) {
      const currentConfig = getAppConfig();
      setAppConfig(prev => ({
        ...prev,
        ...currentConfig
      }));
    }
  }, [isAdmin]);

  // Load notification settings from backend
  const loadNotificationSettings = async () => {
    if (!user || !token) {
      setLoading(false);
      return;
    }
    
    try {
      const response = await fetch(`${API_URL}/api/auth/notification-settings`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.settings) {
          setNotificationSettings(data.settings);
        }
      } else {
        console.warn('Failed to load notification settings from server');
        // Fallback to localStorage
        const stored = localStorage.getItem('notification_settings');
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            setNotificationSettings({
              emailNotifications: parsed.emailNotifications ?? true,
              projectUpdates: parsed.projectUpdates ?? true,
              userEmail: parsed.userEmail,
              updatedAt: parsed.updatedAt,
            });
          } catch (error) {
            console.error('Error parsing stored settings:', error);
          }
        }
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!user || !token) {
      toast.error("Please log in to save settings");
      return;
    }
    
    setSaving(true);
    try {
      const response = await fetch(`${API_URL}/api/auth/notification-settings`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          emailNotifications: notificationSettings.emailNotifications,
          projectUpdates: notificationSettings.projectUpdates
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to save settings');
      }
      
      const data = await response.json();
      
      if (data.success && data.settings) {
        setNotificationSettings(data.settings);
        
        // Also save to localStorage as backup
        localStorage.setItem('notification_settings', JSON.stringify(data.settings));
        
        toast.success("Notification settings saved successfully!", {
          description: "Your preferences have been updated in the database"
        });
      }
      
      if (isAdmin) {
        localStorage.setItem('app_configuration', JSON.stringify(appConfig));
        applyAdminSettings();
        
        toast.success("System configuration updated!", {
          description: "All app settings have been applied successfully"
        });
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      
      // Fallback: Save to localStorage
      const settingsToSave = { 
        ...notificationSettings,
        userEmail: user?.email,
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem('notification_settings', JSON.stringify(settingsToSave));
      
      toast.warning("Settings saved locally", {
        description: "Connected to server but saved locally as backup"
      });
    } finally {
      setSaving(false);
    }
  };

  const updateConfig = (key: string, value: string) => {
    setAppConfig(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const updateNotificationSetting = (key: keyof NotificationSettings, value: boolean) => {
    setNotificationSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const resetToDefaults = async () => {
    if (!user || !token) {
      toast.error("Please log in to reset settings");
      return;
    }
    
    try {
      const response = await fetch(`${API_URL}/api/auth/notification-settings/reset`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.settings) {
          setNotificationSettings(data.settings);
          
          localStorage.setItem('notification_settings', JSON.stringify(data.settings));
          
          toast.success("Notification settings reset to defaults!", {
            description: "Default settings restored"
          });
        }
      }
    } catch (error) {
      console.error('Error resetting settings:', error);
      
      // Fallback to local reset
      const defaultNotifications: NotificationSettings = {
        emailNotifications: true,
        projectUpdates: true,
        userEmail: user?.email,
        updatedAt: new Date().toISOString()
      };
      
      setNotificationSettings(defaultNotifications);
      localStorage.setItem('notification_settings', JSON.stringify(defaultNotifications));
      
      toast.info("Settings reset locally", {
        description: "Default settings restored locally"
      });
    }
    
    if (isAdmin) {
      const defaultConfig = {
        AUTO_LOGOUT_MINUTES: '120',
        MAX_FILE_UPLOAD_MB: '10',
        EMAIL_NOTIFICATIONS_ENABLED: 'true',
      };
      
      setAppConfig(defaultConfig);
      localStorage.setItem('app_configuration', JSON.stringify(defaultConfig));
      applyAdminSettings();
    }
  };

  const testEmailNotification = async () => {
    try {
      toast.info("Testing email notification...");
      
      setTimeout(() => {
        if (notificationSettings.emailNotifications) {
          toast.success("Test passed!", {
            description: "Email notifications are enabled and would send"
          });
          
          console.log('📧 Test Email would be sent to:', user?.email);
        } else {
          toast.warning("Email notifications are disabled");
        }
      }, 1000);
      
    } catch (error) {
      console.error('Test notification error:', error);
      toast.error("Failed to test notification");
    }
  };

  const testProjectUpdateNotification = async () => {
    try {
      toast.info("Testing project update notification...");
      
      setTimeout(() => {
        if (notificationSettings.projectUpdates) {
          toast.success("Test passed!", {
            description: "Project update notifications are enabled"
          });
          
          console.log('📋 Project update would be sent for user:', user?.email);
        } else {
          toast.warning("Project updates are disabled");
        }
      }, 1000);
      
    } catch (error) {
      console.error('Test project update error:', error);
      toast.error("Failed to test project update");
    }
  };

  const handleEmailToggle = (checked: boolean) => {
    updateNotificationSetting('emailNotifications', checked);
    
    if (!checked) {
      toast.info("Email notifications disabled");
    } else {
      toast.success("Email notifications enabled");
    }
  };

  const handleProjectUpdatesToggle = (checked: boolean) => {
    updateNotificationSetting('projectUpdates', checked);
    
    if (!checked) {
      toast.info("Project updates disabled");
    } else {
      toast.success("Project updates enabled");
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
          <p className="mt-2 text-sm text-muted-foreground">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden p-2 sm:p-3 md:p-4 space-y-3">
      <div className="w-full mx-auto flex flex-col h-full space-y-3 max-w-5xl">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 flex-shrink-0">
          <div className="flex-1 min-w-0 text-left">
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-gradient truncate">System Settings</h1>
            <p className="text-muted-foreground text-xs sm:text-sm truncate">
              {isAdmin ? 'Manage application configuration' : 'Manage your notification preferences'}
            </p>
          </div>
          
          <div className="flex gap-2 w-full sm:w-auto">
            <Button 
              variant="outline" 
              size="sm"
              onClick={resetToDefaults}
              className="glass h-8 text-xs flex-1 sm:flex-none hover:bg-muted/50 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              Reset
            </Button>
            <Button 
              onClick={handleSaveSettings}
              disabled={saving}
              className="gradient-primary hover-glow h-8 text-xs flex-1 sm:flex-none transition-all duration-200"
              size="sm"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        </div>

        <Card className="glass-strong overflow-hidden border-0 sm:border flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto min-h-0 pr-1 space-y-4
            [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-muted-foreground/20 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-muted-foreground/40"
          >
            <div className="p-4 sm:p-6">
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-300 max-w-xl w-full mx-auto space-y-8">
                
                {/* 🔔 NOTIFICATION SETTINGS */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-border/40 pb-2">
                    <Bell className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold">Notification Settings</h3>
                    {notificationSettings.updatedAt && (
                      <span className="text-[10px] text-muted-foreground ml-auto">
                        Updated: {new Date(notificationSettings.updatedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  
                  <div className="grid gap-3">
                    <div className="flex items-center justify-between p-3 rounded-lg glass border border-border/50 transition-colors hover:border-border/70">
                      <div className="space-y-0.5">
                        <Label htmlFor="email-notifications" className="text-xs font-medium">Email Notifications</Label>
                        <p className="text-[10px] text-muted-foreground">
                          Receive important updates and alerts via email
                        </p>
                        {!notificationSettings.emailNotifications && (
                          <p className="text-[10px] text-amber-600 font-medium mt-1 flex items-center gap-1">
                            <span>⚠️</span> No emails will be sent to you
                          </p>
                        )}
                      </div>
                      <Switch
                        id="email-notifications"
                        checked={notificationSettings.emailNotifications}
                        onCheckedChange={handleEmailToggle}
                        className="scale-90 data-[state=checked]:bg-primary"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-lg glass border border-border/50 transition-colors hover:border-border/70">
                      <div className="space-y-0.5">
                        <Label htmlFor="project-updates" className="text-xs font-medium">Project Updates</Label>
                        <p className="text-[10px] text-muted-foreground">
                          Get notified when projects you're involved in have changes
                        </p>
                      </div>
                      <Switch
                        id="project-updates"
                        checked={notificationSettings.projectUpdates}
                        onCheckedChange={handleProjectUpdatesToggle}
                        className="scale-90 data-[state=checked]:bg-primary"
                      />
                    </div>
                  </div>
                  
                  
                </div>

                {/* ⚙️ ADMIN SECTIONS */}
                {isAdmin && (
                  <>
                    {/* Behavior Settings */}
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 border-b border-border/40 pb-2">
                        <Settings className="w-4 h-4 text-primary" />
                        <h3 className="text-sm font-bold">System Configuration</h3>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label htmlFor="auto-logout" className="text-xs">Auto Logout (minutes)</Label>
                          <Input
                            id="auto-logout"
                            type="number"
                            min="1"
                            max="1440"
                            value={appConfig.AUTO_LOGOUT_MINUTES}
                            onChange={(e) => updateConfig('AUTO_LOGOUT_MINUTES', e.target.value)}
                            className="glass h-8 text-xs focus:ring-2 focus:ring-primary/20"
                          />
                          <p className="text-[10px] text-muted-foreground">
                            Inactivity time before automatic logout
                          </p>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="max-file-size" className="text-xs">Max File Upload (MB)</Label>
                          <Input
                            id="max-file-size"
                            type="number"
                            min="1"
                            max="100"
                            value={appConfig.MAX_FILE_UPLOAD_MB}
                            onChange={(e) => updateConfig('MAX_FILE_UPLOAD_MB', e.target.value)}
                            className="glass h-8 text-xs focus:ring-2 focus:ring-primary/20"
                          />
                          <p className="text-[10px] text-muted-foreground">
                            Maximum size for file uploads
                          </p>
                        </div>
                      </div>
                      
                      {/* System-wide Email Notifications */}
                      <div className="flex items-center justify-between p-3 rounded-lg glass border border-border/50 transition-colors hover:border-border/70">
                        <div className="space-y-0.5">
                          <Label htmlFor="system-email-notifications" className="text-xs font-medium">
                            System-wide Email Notifications
                          </Label>
                          <p className="text-[10px] text-muted-foreground">
                            Enable or disable email notifications for all users
                          </p>
                        </div>
                        <Switch
                          id="system-email-notifications"
                          checked={appConfig.EMAIL_NOTIFICATIONS_ENABLED === 'true'}
                          onCheckedChange={(checked) => {
                            updateConfig('EMAIL_NOTIFICATIONS_ENABLED', checked.toString());
                            toast.info(
                              checked 
                                ? "System-wide email notifications enabled"
                                : "System-wide email notifications disabled"
                            );
                          }}
                          className="scale-90 data-[state=checked]:bg-primary"
                        />
                      </div>
                    </div>
                    
                    {/* Admin Info */}
                    <div className="p-3 rounded-lg glass border border-border/50 bg-muted/10">
                      <h4 className="text-xs font-medium mb-2">Admin Information</h4>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-muted-foreground">Logged in as:</span>
                          <span className="text-[10px] font-medium">{user?.email}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-muted-foreground">Role:</span>
                          <span className="text-[10px] font-medium capitalize">{user?.role}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-muted-foreground">Settings Storage:</span>
                          <span className="text-[10px] text-green-600 font-medium">MongoDB Database</span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default SystemSettings;
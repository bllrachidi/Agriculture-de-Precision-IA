import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  ArrowLeft,
  Settings as SettingsIcon,
  MapPin,
  Bell,
  Moon,
  Thermometer,
  LogOut,
  Save
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { apiClient } from "@/lib/api";

const Settings = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, updateUser } = useAuth();

  const [settings, setSettings] = useState({
    temperatureUnit: user?.temperature_unit || 'celsius' as 'celsius' | 'fahrenheit',
    alertsEnabled: user?.weather_alerts_enabled ?? true,
    notificationsEnabled: user?.push_notifications_enabled ?? true,
    autoRefresh: user?.auto_refresh_enabled ?? true,
  });

  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setSettings({
        temperatureUnit: user.temperature_unit === 'fahrenheit' ? 'fahrenheit' : 'celsius',
        alertsEnabled: Boolean(user.weather_alerts_enabled),
        notificationsEnabled: Boolean(user.push_notifications_enabled),
        autoRefresh: Boolean(user.auto_refresh_enabled),
      });
    }
  }, [user]);

  const handleSave = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      const updatedUser = await apiClient.updateUserPreferences({
        weather_alerts_enabled: settings.alertsEnabled,
        push_notifications_enabled: settings.notificationsEnabled,
        auto_refresh_enabled: settings.autoRefresh,
        temperature_unit: settings.temperatureUnit,
      });

      updateUser(updatedUser);

      toast({
        title: "✅ Paramètres sauvegardés",
        description: "Vos préférences ont été mises à jour avec succès.",
      });
    } catch (error) {
      console.error('Failed to save settings:', error);
      toast({
        title: "❌ Erreur",
        description: "Impossible de sauvegarder les paramètres.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };



  const handleUnitToggle = () => {
    setSettings(prev => ({
      ...prev,
      temperatureUnit: prev.temperatureUnit === 'celsius' ? 'fahrenheit' : 'celsius'
    }));
  };

  const handleSwitchChange = (key: keyof typeof settings, value: boolean) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleLogout = () => {
    toast({
      title: "🚪 Déconnexion",
      description: "Retour à l'écran d'accueil...",
    });
    setTimeout(() => {
      navigate("/dashboard");
    }, 1000);
  };

  const handleExit = () => {
    toast({
      title: "👋 Au revoir !",
      description: "Merci d'avoir utilisé Weather Watch.",
    });
    setTimeout(() => {
      navigate("/dashboard");
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-gradient-sky p-4">
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="glass"
            size="icon"
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-white text-xl font-bold">Paramètres</h1>
        </div>



        <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Thermometer className="w-5 h-5 text-orange-500" />
              Unités & affichage
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label>Unité de température</Label>
                <p className="text-sm text-muted-foreground">
                  {settings.temperatureUnit === 'celsius' ? 'Celsius (°C)' : 'Fahrenheit (°F)'}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleUnitToggle}
              >
                {settings.temperatureUnit === 'celsius' ? '°F' : '°C'}
              </Button>
            </div>
            
          
          </CardContent>
        </Card>

        <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-blue-500" />
              Notifications & alertes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label htmlFor="alerts">Alertes météo</Label>
                <p className="text-sm text-muted-foreground">
                  Recevoir des alertes pour conditions extrêmes
                </p>
              </div>
              <Switch
                id="alerts"
                checked={settings.alertsEnabled}
                onCheckedChange={(checked) => handleSwitchChange('alertsEnabled', checked)}
              />
            </div>
            
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label htmlFor="notifications">Notifications push</Label>
                <p className="text-sm text-muted-foreground">
                  Notifications quotidiennes de la météo
                </p>
              </div>
              <Switch
                id="notifications"
                checked={settings.notificationsEnabled}
                onCheckedChange={(checked) => handleSwitchChange('notificationsEnabled', checked)}
              />
            </div>
            
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label htmlFor="auto-refresh">Actualisation auto</Label>
                <p className="text-sm text-muted-foreground">
                  Mettre à jour automatiquement les données
                </p>
              </div>
              <Switch
                id="auto-refresh"
                checked={settings.autoRefresh}
                onCheckedChange={(checked) => handleSwitchChange('autoRefresh', checked)}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
          <CardHeader>
            <CardTitle className="text-base">Seuils d'alerte personnalisés</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-sm">Temp. élevée</Label>
                <Input type="number" defaultValue="38" className="h-8" />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">Humidité faible</Label>
                <Input type="number" defaultValue="25" className="h-8" />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">Vent fort (km/h)</Label>
                <Input type="number" defaultValue="40" className="h-8" />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">UV dangereux</Label>
                <Input type="number" defaultValue="8" className="h-8" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Button
          variant="weather"
          size="lg"
          className="w-full"
          onClick={handleSave}
          disabled={isLoading}
        >
          <Save className="w-5 h-5" />
          {isLoading ? "Sauvegarde..." : "Sauvegarder les paramètres"}
        </Button>

        <div className="space-y-3 pt-4">
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={() => navigate("/change-favorite-city")}
          >
            <MapPin className="w-5 h-5" />
            Changer de ville
          </Button>
          
          <Button
            variant="outline"
            size="lg"
            className="w-full"
            onClick={handleLogout}
          >
            <LogOut className="w-5 h-5" />
            Retour à l'accueil
          </Button>
          
          <Button
            variant="destructive"
            size="lg"
            className="w-full"
            onClick={handleExit}
          >
            Quitter l'application
          </Button>
        </div>

        <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
          <CardContent className="p-4 text-center text-sm text-muted-foreground">
            <p>Weather Watch v1.0</p>
            <p>Votre assistant météo intelligent</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Settings;
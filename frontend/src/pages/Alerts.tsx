import { useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiClient } from "@/lib/api";
import {
  ArrowLeft,
  AlertTriangle,
  Thermometer,
  Droplets,
  CheckCircle,
  Wind,
  Sun,
  Sprout,
  Loader2,
  Settings
} from "lucide-react";

interface Alert {
  id: string;
  type: 'temperature' | 'humidity' | 'wind' | 'uv' | 'irrigation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  icon: React.ReactNode;
  timestamp?: string;
  confidence?: number;
}

interface IrrigationAlert {
  city_id: number;
  city_name: string;
  current_conditions: {
    moisture: number;
    temperature: number;
    humidity: number;
    last_updated: string;
  };
  irrigation_recommendation: {
    prediction: number;
    recommendation: string;
    confidence: number;
    risk_level: string;
  };
  alert: {
    level: string;
    message: string;
    priority: number;
    timestamp: string;
  };
}

const Alerts = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const [irrigationAlert, setIrrigationAlert] = useState<IrrigationAlert | null>(null);
  const [weatherData, setWeatherData] = useState<any>(null);
  const [userThresholds, setUserThresholds] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const cityId = searchParams.get('cityId') || localStorage.getItem('selectedCityId') || localStorage.getItem('currentCityId');

  console.log('Alert page cityId sources:', {
    urlParam: searchParams.get('cityId'),
    selectedCity: localStorage.getItem('selectedCityId'),
    currentCity: localStorage.getItem('currentCityId'),
    final: cityId
  });

  const currentWeather = weatherData ? {
    temperature: weatherData.temperature || 25,
    humidity: weatherData.humidity || 60,
    windSpeed: weatherData.wind_speed || 10,
    uvIndex: weatherData.uv_index || 5,
    pressure: weatherData.pressure || 1013,
    visibility: weatherData.visibility || 10,
    feels_like: weatherData.feels_like || weatherData.temperature || 25,
    ph_level: weatherData.ph_level || 7,
    moisture: weatherData.moisture || 50
  } : {
    temperature: 40,
    humidity: 20,   
    windSpeed: 45, 
    uvIndex: 9,     
    pressure: 980,   
    visibility: 3,  
    feels_like: 45, 
    ph_level: 8.5,  
    moisture: 20    
  };

  useEffect(() => {
    const fetchAlertsData = async () => {
      console.log('Fetching alerts data for cityId:', cityId);

      if (!cityId || cityId === 'null' || cityId === 'undefined') {
        console.log('No valid cityId available, skipping alerts');
        setLoading(false);
        return;
      }

      const numericCityId = parseInt(cityId);
      if (isNaN(numericCityId)) {
        console.log('Invalid cityId (NaN), skipping alerts');
        setLoading(false);
        return;
      }

      try {
        console.log('Fetching weather data for city:', numericCityId);
        const weather = await apiClient.getWeatherByCityId(numericCityId);
        console.log('Weather data received:', weather);
        setWeatherData(weather);

        if ((weather as any).user_thresholds) {
          console.log('User thresholds loaded from alert service:', (weather as any).user_thresholds);
          setUserThresholds((weather as any).user_thresholds);
        } else {
          console.log('No user thresholds in response, using defaults');
          setUserThresholds({
            temp_high_critical: 40.0,
            temp_high_warning: 38.0,    
            temp_low_critical: 0.0,
            humidity_low_critical: 20.0,
            humidity_low_warning: 25.0,
            humidity_high_warning: 85.0,
            wind_critical: 60.0,
            wind_high: 40.0,            
            wind_moderate: 25.0,
            uv_extreme: 11.0,
            uv_very_high: 8.0,        
            uv_high: 6.0,
            pressure_very_low: 980.0,
            pressure_low: 1000.0,
            pressure_high: 1030.0,
            visibility_critical: 1.0,
            visibility_low: 5.0,
            ph_high: 8.5,
            ph_low: 6.0,
            moisture_low: 30.0
          });
        }

        console.log('Calling irrigation API for city:', numericCityId);
        const alerts = await apiClient.getIrrigationAlerts(numericCityId);
        console.log('Irrigation alerts received:', alerts);
        setIrrigationAlert(alerts);
      } catch (error) {
        console.error('Failed to fetch alerts data:', error);
        toast({
          title: "Erreur",
          description: "Impossible de récupérer les données d'alertes.",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchAlertsData();
  }, [cityId, toast]);

  const generateAlerts = (): Alert[] => {
    const alerts: Alert[] = [];

    const thresholds = userThresholds || {
      temp_high_critical: 40.0,
      temp_high_warning: 38.0,  
      temp_low_critical: 0.0,
      temp_feels_like_diff: 5.0,
      humidity_low_critical: 20.0,
      humidity_low_warning: 25.0,
      humidity_high_warning: 85.0,
      wind_critical: 60.0,
      wind_high: 40.0,           
      wind_moderate: 25.0,
      uv_extreme: 11.0,
      uv_very_high: 8.0,        
      uv_high: 6.0,
      pressure_very_low: 980.0,
      pressure_low: 1000.0,
      pressure_high: 1030.0,
      visibility_critical: 1.0,
      visibility_low: 5.0,
      ph_high: 8.5,
      ph_low: 6.0,
      moisture_low: 30.0
    };

    if (currentWeather.temperature > thresholds.temp_high_critical) {
      alerts.push({
        id: 'temp-extreme',
        type: 'temperature',
        severity: 'critical',
        title: 'Canicule extrême',
        message: `🌡️ ${currentWeather.temperature}°C - DANGER ! Restez à l'intérieur, hydratez-vous constamment et cherchez des lieux climatisés.`,
        icon: <Thermometer className="w-5 h-5" />
      });
    } else if (currentWeather.temperature > thresholds.temp_high_warning) {
      alerts.push({
        id: 'temp-high',
        type: 'temperature',
        severity: 'high',
        title: 'Forte chaleur',
        message: `🌡️ ${currentWeather.temperature}°C - Évitez l'exposition prolongée au soleil, restez hydraté et portez des vêtements légers.`,
        icon: <Thermometer className="w-5 h-5" />
      });
    } else if (currentWeather.temperature < thresholds.temp_low_critical) {
      alerts.push({
        id: 'temp-freeze',
        type: 'temperature',
        severity: 'high',
        title: 'Gel',
        message: `🧊 ${currentWeather.temperature}°C - Risque de gel ! Protégez les plantes et attention aux routes glissantes.`,
        icon: <Thermometer className="w-5 h-5" />
      });
    }

    if (currentWeather.feels_like > currentWeather.temperature + thresholds.temp_feels_like_diff) {
      alerts.push({
        id: 'feels-like-high',
        type: 'temperature',
        severity: 'medium',
        title: 'Sensation de chaleur élevée',
        message: `🌡️ Ressenti ${currentWeather.feels_like}°C - L'humidité amplifie la sensation de chaleur. Restez hydraté.`,
        icon: <Thermometer className="w-5 h-5" />
      });
    }

    if (currentWeather.humidity < thresholds.humidity_low_critical) {
      alerts.push({
        id: 'humidity-very-low',
        type: 'humidity',
        severity: 'high',
        title: 'Air extrêmement sec',
        message: `💧 ${currentWeather.humidity}% - Risque de déshydratation et d'irritation. Utilisez un humidificateur et hydratez-vous.`,
        icon: <Droplets className="w-5 h-5" />
      });
    } else if (currentWeather.humidity < thresholds.humidity_low_warning) {
      alerts.push({
        id: 'humidity-low',
        type: 'humidity',
        severity: 'medium',
        title: 'Air sec',
        message: `💧 ${currentWeather.humidity}% - L'air est sec. Hydratez-vous régulièrement et protégez votre peau.`,
        icon: <Droplets className="w-5 h-5" />
      });
    } else if (currentWeather.humidity > thresholds.humidity_high_warning) {
      alerts.push({
        id: 'humidity-high',
        type: 'humidity',
        severity: 'medium',
        title: 'Humidité très élevée',
        message: `💧 ${currentWeather.humidity}% - Air très humide. Risque de sensation d'étouffement et de moisissures.`,
        icon: <Droplets className="w-5 h-5" />
      });
    }

    if (currentWeather.windSpeed > thresholds.wind_critical) {
      alerts.push({
        id: 'wind-extreme',
        type: 'wind',
        severity: 'critical',
        title: 'Vents violents',
        message: `💨 ${currentWeather.windSpeed} km/h - DANGER ! Restez à l'intérieur, risque de chute d'arbres et d'objets.`,
        icon: <Wind className="w-5 h-5" />
      });
    } else if (currentWeather.windSpeed > thresholds.wind_high) {
      alerts.push({
        id: 'wind-high',
        type: 'wind',
        severity: 'high',
        title: 'Vents forts',
        message: `💨 ${currentWeather.windSpeed} km/h - Attention aux rafales ! Sécurisez les objets légers et évitez les zones exposées.`,
        icon: <Wind className="w-5 h-5" />
      });
    } else if (currentWeather.windSpeed > thresholds.wind_moderate) {
      alerts.push({
        id: 'wind-moderate',
        type: 'wind',
        severity: 'medium',
        title: 'Vent modéré à fort',
        message: `💨 ${currentWeather.windSpeed} km/h - Vent notable. Attention aux activités en extérieur.`,
        icon: <Wind className="w-5 h-5" />
      });
    }

    if (currentWeather.uvIndex >= thresholds.uv_extreme) {
      alerts.push({
        id: 'uv-extreme',
        type: 'uv',
        severity: 'critical',
        title: 'UV extrême',
        message: `☀️ UV ${currentWeather.uvIndex} - DANGER ! Évitez toute exposition. Protection maximale indispensable.`,
        icon: <Sun className="w-5 h-5" />
      });
    } else if (currentWeather.uvIndex >= thresholds.uv_very_high) {
      alerts.push({
        id: 'uv-very-high',
        type: 'uv',
        severity: 'high',
        title: 'UV très élevé',
        message: `☀️ UV ${currentWeather.uvIndex} - Protection solaire indispensable ! Crème SPF 50+, vêtements couvrants, lunettes.`,
        icon: <Sun className="w-5 h-5" />
      });
    } else if (currentWeather.uvIndex >= thresholds.uv_high) {
      alerts.push({
        id: 'uv-high',
        type: 'uv',
        severity: 'medium',
        title: 'UV élevé',
        message: `☀️ UV ${currentWeather.uvIndex} - Protection recommandée. Crème solaire et chapeau conseillés.`,
        icon: <Sun className="w-5 h-5" />
      });
    }

    if (currentWeather.pressure < thresholds.pressure_very_low) {
      alerts.push({
        id: 'pressure-very-low',
        type: 'temperature',
        severity: 'high',
        title: 'Pression très basse',
        message: `🌀 ${currentWeather.pressure} hPa - Risque de tempête. Conditions météo instables à prévoir.`,
        icon: <AlertTriangle className="w-5 h-5" />
      });
    } else if (currentWeather.pressure < thresholds.pressure_low) {
      alerts.push({
        id: 'pressure-low',
        type: 'temperature',
        severity: 'medium',
        title: 'Pression basse',
        message: `🌀 ${currentWeather.pressure} hPa - Temps instable possible. Surveillez l'évolution météo.`,
        icon: <AlertTriangle className="w-5 h-5" />
      });
    } else if (currentWeather.pressure > thresholds.pressure_high) {
      alerts.push({
        id: 'pressure-high',
        type: 'temperature',
        severity: 'low',
        title: 'Haute pression',
        message: `🌤️ ${currentWeather.pressure} hPa - Temps stable et ensoleillé à prévoir.`,
        icon: <CheckCircle className="w-5 h-5" />
      });
    }

    if (currentWeather.visibility < thresholds.visibility_critical) {
      alerts.push({
        id: 'visibility-very-low',
        type: 'temperature',
        severity: 'critical',
        title: 'Visibilité très réduite',
        message: `🌫️ ${currentWeather.visibility} km - DANGER ! Brouillard dense. Évitez les déplacements.`,
        icon: <AlertTriangle className="w-5 h-5" />
      });
    } else if (currentWeather.visibility < thresholds.visibility_low) {
      alerts.push({
        id: 'visibility-low',
        type: 'temperature',
        severity: 'high',
        title: 'Visibilité réduite',
        message: `🌫️ ${currentWeather.visibility} km - Brouillard ou brume. Conduisez prudemment.`,
        icon: <AlertTriangle className="w-5 h-5" />
      });
    }

    if (currentWeather.ph_level > thresholds.ph_high) {
      alerts.push({
        id: 'ph-high',
        type: 'temperature',
        severity: 'medium',
        title: 'pH élevé',
        message: `🧪 pH ${currentWeather.ph_level} - Sol alcalin. Peut affecter la croissance des plantes.`,
        icon: <AlertTriangle className="w-5 h-5" />
      });
    } else if (currentWeather.ph_level < thresholds.ph_low) {
      alerts.push({
        id: 'ph-low',
        type: 'temperature',
        severity: 'medium',
        title: 'pH bas',
        message: `🧪 pH ${currentWeather.ph_level} - Sol acide. Peut nécessiter un amendement calcaire.`,
        icon: <AlertTriangle className="w-5 h-5" />
      });
    }

    if (currentWeather.moisture < thresholds.moisture_low) {
      alerts.push({
        id: 'soil-dry',
        type: 'humidity',
        severity: 'medium',
        title: 'Sol sec',
        message: `🌱 ${currentWeather.moisture}% - Humidité du sol faible. Irrigation recommandée pour les plantes.`,
        icon: <Droplets className="w-5 h-5" />
      });
    }

    if (irrigationAlert) {
      const alertLevel = irrigationAlert.alert.level.toLowerCase();
      let severity: 'low' | 'medium' | 'high' | 'critical' = 'low';

      switch (alertLevel) {
        case 'critical':
          severity = 'critical';
          break;
        case 'high':
          severity = 'high';
          break;
        case 'medium':
          severity = 'medium';
          break;
        case 'warning':
          severity = 'medium';
          break;
        default:
          severity = 'low';
      }

      alerts.push({
        id: 'irrigation-alert',
        type: 'irrigation',
        severity,
        title: `Irrigation - ${irrigationAlert.city_name}`,
        message: irrigationAlert.alert.message,
        icon: <Sprout className="w-5 h-5" />,
        timestamp: irrigationAlert.alert.timestamp,
        confidence: irrigationAlert.irrigation_recommendation.confidence
      });
    } else if (cityId && !loading) {
      alerts.push({
        id: 'irrigation-demo',
        type: 'irrigation',
        severity: 'medium',
        title: 'Irrigation - Système de démonstration',
        message: '🌱 Service d\'irrigation ML en cours de démarrage. Vérifiez l\'humidité du sol manuellement.',
        icon: <Sprout className="w-5 h-5" />,
        timestamp: new Date().toISOString(),
        confidence: 85
      });
    }

    return alerts;
  };

  const alerts = generateAlerts();

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-600 text-white animate-pulse';
      case 'high': return 'bg-destructive text-destructive-foreground';
      case 'medium': return 'bg-warning text-warning-foreground';
      case 'low': return 'bg-blue-500 text-white';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getSeverityLabel = (severity: string) => {
    switch (severity) {
      case 'critical': return 'CRITIQUE';
      case 'high': return 'Élevé';
      case 'medium': return 'Moyen';
      case 'low': return 'Faible';
      default: return 'Inconnu';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-sky p-4">
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Button
              variant="glass"
              size="icon"
              onClick={() => navigate("/dashboard")}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <h1 className="text-white text-xl font-bold">Alertes météo</h1>
          </div>
          <Button
            variant="glass"
            size="icon"
            onClick={() => navigate('/alert-settings')}
            title="Paramètres des alertes"
          >
            <Settings className="w-5 h-5" />
          </Button>
        </div>

        <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-primary" />
              Conditions actuelles
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex items-center gap-2">
                <Thermometer className="w-4 h-4 text-orange-500" />
                <span>{currentWeather.temperature}°C</span>
              </div>
              <div className="flex items-center gap-2">
                <Droplets className="w-4 h-4 text-blue-500" />
                <span>{currentWeather.humidity}%</span>
              </div>
              <div className="flex items-center gap-2">
                <Wind className="w-4 h-4 text-gray-500" />
                <span>{currentWeather.windSpeed} km/h</span>
              </div>
              <div className="flex items-center gap-2">
                <Sun className="w-4 h-4 text-yellow-500" />
                <span>UV {currentWeather.uvIndex}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {loading && (
          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4">
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Chargement des alertes d'irrigation...</span>
              </div>
            </CardContent>
          </Card>
        )}

        {!loading && alerts.length > 0 ? (
          <div className="space-y-3">
            <h2 className="text-white font-semibold text-lg">
              ⚠️ Alertes actives ({alerts.length})
            </h2>
            
            {alerts.map((alert) => (
              <Card key={alert.id} className="bg-white/95 backdrop-blur-sm shadow-soft">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 p-2 rounded-full bg-orange-100">
                      {alert.icon}
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-foreground">{alert.title}</h3>
                        <Badge className={getSeverityColor(alert.severity)}>
                          {getSeverityLabel(alert.severity)}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{alert.message}</p>

                      {alert.type === 'irrigation' && irrigationAlert && (
                        <div className="mt-3 p-3 bg-green-50 rounded-lg border border-green-200">
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="font-medium">Humidité du sol:</span>
                              <span className="ml-1">{irrigationAlert.current_conditions.moisture}%</span>
                            </div>
                            <div>
                              <span className="font-medium">Température:</span>
                              <span className="ml-1">{irrigationAlert.current_conditions.temperature}°C</span>
                            </div>
                            <div>
                              <span className="font-medium">Confiance:</span>
                              <span className="ml-1">{alert.confidence}%</span>
                            </div>
                            <div>
                              <span className="font-medium">Risque:</span>
                              <span className="ml-1">{irrigationAlert.irrigation_recommendation.risk_level}</span>
                            </div>
                          </div>
                          <div className="mt-2 text-xs text-green-700">
                            <strong>Recommandation:</strong> {irrigationAlert.irrigation_recommendation.recommendation}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
            <CardContent className="p-8 text-center">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-foreground mb-2">
                ✅ Aucune alerte active
              </h2>
              <p className="text-muted-foreground">
                Toutes les conditions météorologiques sont dans les limites normales.
              </p>
            </CardContent>
          </Card>
        )}

        <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
          <CardHeader>
            <CardTitle className="text-base">Seuils d'alerte</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <div className="flex justify-between">
              <span>Température élevée:</span>
              <span>&gt; {userThresholds?.temp_high_warning || 38}°C</span>
            </div>
            <div className="flex justify-between">
              <span>Humidité faible:</span>
              <span>&lt; {userThresholds?.humidity_low_warning || 25}%</span>
            </div>
            <div className="flex justify-between">
              <span>Vents forts:</span>
              <span>&gt; {userThresholds?.wind_high || 40} km/h</span>
            </div>
            <div className="flex justify-between">
              <span>UV dangereux:</span>
              <span>&gt; {userThresholds?.uv_very_high || 8}</span>
            </div>
          </CardContent>
        </Card>

        <Button
          variant="weather"
          size="lg"
          className="w-full"
          onClick={() => navigate("/dashboard")}
        >
          Retour au tableau de bord
        </Button>
      </div>
    </div>
  );
};

export default Alerts;
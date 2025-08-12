import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  BarChart3,
  Thermometer,
  Droplets,
  TrendingUp,
  TrendingDown,
  Calendar,
  Loader2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { apiClient } from "@/lib/api";
import { convertAndFormatTemperature } from "@/lib/temperature";

interface HistoryData {
  id: number;
  city_id: number;
  temperature: number;
  temperature_max?: number;
  temperature_min?: number;
  humidity: number;
  humidity_max?: number;
  humidity_min?: number;
  pressure: number;
  wind_speed: number;
  wind_direction: number;
  precipitation?: number;
  weathercode?: number;
  uv_index?: number;
  ph_level?: number;
  moisture?: number;
  description: string;
  icon: string;
  fetched_at: string;
  tempTrend?: 'up' | 'down' | 'stable';
  humidityTrend?: 'up' | 'down' | 'stable';
}

const History = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();

  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [historyData, setHistoryData] = useState<HistoryData[]>([]);
  const [forecastData, setForecastData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cityName, setCityName] = useState<string>('');
  const [dataType, setDataType] = useState<'history' | 'forecast'>('history');

  const cityId = searchParams.get('cityId')
    ? parseInt(searchParams.get('cityId')!)
    : user?.favorite_city_id;

  const cityNameParam = searchParams.get('city') || user?.favorite_city_name || 'Votre ville';

  useEffect(() => {
    const fetchHistoryData = async () => {
      if (!cityId) {
        toast({
          title: "Aucune ville sélectionnée",
          description: "Veuillez sélectionner une ville pour voir l'historique",
          variant: "destructive",
        });
        navigate('/dashboard');
        return;
      }

      setIsLoading(true);
      try {
        const days = viewMode === 'daily' ? 7 : 30;

        if (dataType === 'history') {
          const historicalResponse = await apiClient.getHistoricalWeatherArchive(cityId, days);

          const convertedData = historicalResponse.weather_data.map((item: any, index: number) => {
            const prevItem = historicalResponse.weather_data[index - 1];

            let tempTrend: 'up' | 'down' | 'stable' = 'stable';
            let humidityTrend: 'up' | 'down' | 'stable' = 'stable';

            if (prevItem) {
              const tempDiff = item.temperature - prevItem.temperature;
              const humidityDiff = item.humidity - prevItem.humidity;

              tempTrend = tempDiff > 1 ? 'up' : tempDiff < -1 ? 'down' : 'stable';
              humidityTrend = humidityDiff > 5 ? 'up' : humidityDiff < -5 ? 'down' : 'stable';
            }

            return {
              id: index,
              city_id: cityId,
              temperature: item.temperature,
              humidity: item.humidity,
              pressure: item.pressure,
              wind_speed: item.wind_speed,
              wind_direction: item.wind_direction,
              description: item.description,
              icon: item.icon,
              fetched_at: item.date,
              tempTrend,
              humidityTrend
            };
          });

          setHistoryData(convertedData);
          setForecastData([]);
        } else {
          const forecastResponse = await apiClient.getForecastOpenMeteo(cityId, days);

          const convertedForecast = forecastResponse.forecast_data.map((item: any, index: number) => {
            const prevItem = forecastResponse.forecast_data[index - 1];

            let tempTrend: 'up' | 'down' | 'stable' = 'stable';
            let humidityTrend: 'up' | 'down' | 'stable' = 'stable';

            if (prevItem) {
              const tempDiff = item.temperature - prevItem.temperature;
              const humidityDiff = item.humidity - prevItem.humidity;

              tempTrend = tempDiff > 1 ? 'up' : tempDiff < -1 ? 'down' : 'stable';
              humidityTrend = humidityDiff > 5 ? 'up' : humidityDiff < -5 ? 'down' : 'stable';
            }

            return {
              id: index,
              city_id: cityId,
              temperature: item.temperature,
              temperature_max: item.temperature_max,
              temperature_min: item.temperature_min,
              humidity: item.humidity,
              humidity_max: item.humidity_max,
              humidity_min: item.humidity_min,
              pressure: item.pressure,
              wind_speed: item.wind_speed,
              wind_direction: item.wind_direction,
              precipitation: item.precipitation,
              weathercode: item.weathercode,
              description: item.description,
              icon: item.icon,
              fetched_at: item.date,
              tempTrend,
              humidityTrend
            };
          });

          setForecastData(convertedForecast);
          setHistoryData([]);
        }

        setCityName(cityNameParam);
      } catch (error) {
        console.error('Failed to fetch weather history:', error);
        toast({
          title: "Erreur de chargement",
          description: "Impossible de charger l'historique météo",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchHistoryData();
  }, [cityId, viewMode, dataType, cityNameParam, toast, navigate]);

  const getDateLabel = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Aujourd\'hui';
    if (date.toDateString() === yesterday.toDateString()) return 'Hier';

    return date.toLocaleDateString('fr-FR', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  };

  const displayTemperature = (celsius: number): string => {
    if (!user) return `${Math.round(celsius)}°C`;
    return convertAndFormatTemperature(celsius, 'celsius', user.temperature_unit, 0);
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <TrendingUp className="w-4 h-4 text-green-500" />;
      case 'down': return <TrendingDown className="w-4 h-4 text-red-500" />;
      default: return <div className="w-4 h-4 rounded-full bg-gray-300" />;
    }
  };

  const getTrendColor = (trend: string) => {
    switch (trend) {
      case 'up': return 'text-green-600';
      case 'down': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const currentData = dataType === 'history' ? historyData : forecastData;

  const maxTemp = currentData.length > 0 ? Math.max(...currentData.map(d => d.temperature)) : 25;
  const minTemp = currentData.length > 0 ? Math.min(...currentData.map(d => d.temperature)) : 15;
  const maxHumidity = currentData.length > 0 ? Math.max(...currentData.map(d => d.humidity)) : 100;
  const minHumidity = currentData.length > 0 ? Math.min(...currentData.map(d => d.humidity)) : 30;





  const getBarHeight = (value: number, max: number, min: number) => {
    if (max === min) return 50; 

    const range = max - min;
    const normalizedValue = (value - min) / range; 

    const minHeight = 10;
    const maxHeight = 100;
    const heightRange = maxHeight - minHeight;

    const proportionalHeight = minHeight + (normalizedValue * heightRange);

    return Math.round(proportionalHeight);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-sky flex items-center justify-center">
        <div className="text-center text-white">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>Chargement de l'historique météo...</p>
        </div>
      </div>
    );
  }

  if (currentData.length === 0) {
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
            <h1 className="text-white text-xl font-bold">Historique & graphiques</h1>
          </div>

          <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
            <CardContent className="p-8 text-center">
              <BarChart3 className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Aucun historique disponible</h3>
              <p className="text-muted-foreground mb-4">
                Il n'y a pas encore de données météo historiques pour cette ville.
              </p>
              <Button onClick={() => navigate("/dashboard")}>
                Retour au tableau de bord
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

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
          <div>
            <h1 className="text-white text-xl font-bold">Historique & graphiques</h1>
            <p className="text-white/80 text-sm">📍 {cityName}</p>
          </div>
        </div>

        <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
          <CardContent className="p-4">
            <div className="flex gap-2 mb-3">
              <Button
                variant={dataType === 'history' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setDataType('history')}
                className="flex-1"
              >
                <BarChart3 className="w-4 h-4 mr-2" />
                Historique
              </Button>
              <Button
                variant={dataType === 'forecast' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setDataType('forecast')}
                className="flex-1"
              >
                <Calendar className="w-4 h-4 mr-2" />
                Prévisions
              </Button>
            </div>

            <div className="flex gap-2">
              <Button
                variant={viewMode === 'daily' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('daily')}
                className="flex-1"
              >
                7 jours
              </Button>
              <Button
                variant={viewMode === 'weekly' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('weekly')}
                className="flex-1"
              >
                30 jours
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Thermometer className="w-5 h-5 text-orange-500" />
              {dataType === 'history' ? 'Historique des températures' : 'Prévisions de température'} ({viewMode === 'daily' ? '7' : '30'} jours)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 overflow-hidden">
            <div className={`${viewMode === 'weekly' ? 'overflow-x-auto' : ''}`}>
              <div className={`flex gap-1 mb-4 ${viewMode === 'weekly' ? 'pb-2' : 'justify-between'}`}
                   style={{ width: viewMode === 'weekly' ? '800px' : 'auto' }}>
              {currentData.slice().reverse().slice(0, viewMode === 'daily' ? 7 : 30).map((data, index) => {
                const barHeight = getBarHeight(data.temperature, maxTemp, minTemp);
                return (
                  <div key={data.id} className={`flex flex-col items-center relative ${viewMode === 'weekly' ? 'w-[24px] flex-shrink-0' : 'flex-1'}`}>
                    <div className="w-full h-32 relative">
                      <div
                        className="bg-gradient-to-t from-orange-400 to-orange-300 rounded-t-sm w-full absolute bottom-0 transition-all"
                        style={{
                          height: `${barHeight}%`,
                          minHeight: '4px'
                        }}
                      />
                    </div>
                    <span className="text-xs text-center mt-2 font-medium">
                      {dataType === 'forecast' && data.temperature_max && data.temperature_min ? (
                        <div className="flex flex-col">
                          <span className="text-red-600">{displayTemperature(data.temperature_max).replace('°C', '°').replace('°F', '°')}</span>
                          <span className="text-blue-600">{displayTemperature(data.temperature_min).replace('°C', '°').replace('°F', '°')}</span>
                        </div>
                      ) : (
                        displayTemperature(data.temperature).replace('°C', '°').replace('°F', '°')
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {getDateLabel(data.fetched_at).slice(0, 3)}
                      {dataType === 'forecast' && data.precipitation !== undefined && data.precipitation > 0 && (
                        <div className="text-blue-500 text-[10px]">
                          {data.precipitation}mm
                        </div>
                      )}
                    </span>
                  </div>
                );
              })}
              </div>
            </div>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Min: {displayTemperature(minTemp)}</span>
              <span>Max: {displayTemperature(maxTemp)}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Droplets className="w-5 h-5 text-blue-500" />
              {dataType === 'history' ? 'Historique de l\'humidité' : 'Prévisions d\'humidité'} ({viewMode === 'daily' ? '7' : '30'} jours)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 overflow-hidden">
            <div className={`${viewMode === 'weekly' ? 'overflow-x-auto' : ''}`}>
              <div className={`flex gap-1 mb-4 ${viewMode === 'weekly' ? 'pb-2' : 'justify-between'}`}
                   style={{ width: viewMode === 'weekly' ? '800px' : 'auto' }}>
              {currentData.slice().reverse().slice(0, viewMode === 'daily' ? 7 : 30).map((data, index) => {
                const barHeight = getBarHeight(data.humidity, maxHumidity, minHumidity);
                return (
                  <div key={data.id} className={`flex flex-col items-center relative ${viewMode === 'weekly' ? 'w-[24px] flex-shrink-0' : 'flex-1'}`}>
                    <div className="w-full h-32 relative">
                      <div
                        className="bg-gradient-to-t from-blue-400 to-blue-300 rounded-t-sm w-full absolute bottom-0 transition-all"
                        style={{
                          height: `${barHeight}%`,
                          minHeight: '4px'
                        }}
                      />
                    </div>
                    <span className="text-xs text-center mt-2 font-medium">
                      {dataType === 'forecast' && data.humidity_max && data.humidity_min ? (
                        <div className="flex flex-col">
                          <span className="text-blue-700">{Math.round(data.humidity_max)}%</span>
                          <span className="text-blue-400">{Math.round(data.humidity_min)}%</span>
                        </div>
                      ) : (
                        `${Math.round(data.humidity)}%`
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {getDateLabel(data.fetched_at).slice(0, 3)}
                    </span>
                  </div>
                );
              })}
              </div>
            </div>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Min: {Math.round(minHumidity)}%</span>
              <span>Max: {Math.round(maxHumidity)}%</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
          <CardHeader>
            <CardTitle>{dataType === 'history' ? 'Historique détaillé' : 'Prévisions détaillées'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {currentData.slice(0, 5).map((data, index) => (
              <div key={data.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <div className="text-sm font-medium">
                    {getDateLabel(data.fetched_at)}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {data.description}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1">
                    <Thermometer className="w-4 h-4 text-orange-500" />
                    <span className={`text-sm font-medium ${getTrendColor(data.tempTrend || 'stable')}`}>
                      {displayTemperature(data.temperature)}
                    </span>
                    {getTrendIcon(data.tempTrend || 'stable')}
                  </div>

                  <div className="flex items-center gap-1">
                    <Droplets className="w-4 h-4 text-blue-500" />
                    <span className={`text-sm font-medium ${getTrendColor(data.humidityTrend || 'stable')}`}>
                      {Math.round(data.humidity)}%
                    </span>
                    {getTrendIcon(data.humidityTrend || 'stable')}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-4">
          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4 text-center">
              <Thermometer className="w-6 h-6 text-orange-500 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Moyenne {viewMode === 'daily' ? '7j' : '30j'}</p>
              <p className="text-lg font-bold">
                {currentData.length > 0 ? displayTemperature(Math.round(currentData.reduce((sum, d) => sum + d.temperature, 0) / currentData.length)) : '--'}
              </p>
            </CardContent>
          </Card>
          
          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4 text-center">
              <Droplets className="w-6 h-6 text-blue-500 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Humidité moy.</p>
              <p className="text-lg font-bold">
                {currentData.length > 0 ? Math.round(currentData.reduce((sum, d) => sum + d.humidity, 0) / currentData.length) : '--'}%
              </p>
            </CardContent>
          </Card>
        </div>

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

export default History;
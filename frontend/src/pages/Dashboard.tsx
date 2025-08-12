import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MapPin,
  Thermometer,
  Droplets,
  Wind,
  Gauge,
  Sun,
  Sunset,
  RefreshCw,
  AlertTriangle,
  BarChart3,
  Beaker,
  Waves,
  Settings,
  ArrowLeft,
  MessageCircle,
  User,
  LogOut,
  Sprout,
  Microscope,
  Map
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { apiClient, WeatherData } from "@/lib/api";
import { convertAndFormatTemperature } from "@/lib/temperature";
import { requestNotificationPermission, showWeatherUpdate } from "@/lib/notifications";
import Chatbot from "@/components/Chatbot";
import LocationPicker from "@/components/LocationPicker";

const Dashboard = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { user, isAuthenticated, logout, isLoading: authLoading } = useAuth();

  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showChatbot, setShowChatbot] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const AUTO_REFRESH_INTERVAL = 300000;

  const cityId = searchParams.get('cityId');
  const cityName = searchParams.get('city');

  const fetchWeatherData = async () => {
    if (!cityId && !cityName) {
      if (isAuthenticated && user?.favorite_city_id) {
        setIsLoading(true);
        try {
          const data = await apiClient.getWeatherByCityId(user.favorite_city_id);
          setWeatherData(data);
          return;
        } catch (error) {
          console.error("Failed to fetch favorite city weather:", error);
          toast({
            title: "Failed to load your favorite city",
            description: "There was an issue loading your weather data.",
            variant: "destructive",
          });
        } finally {
          setIsLoading(false);
        }
      } else {
        setShowLocationPicker(true);
      }
      return;
    }

    setIsLoading(true);
    try {
      let data: WeatherData;

      if (cityId) {
        data = await apiClient.getWeatherByCityId(parseInt(cityId));
      } else if (cityName) {
        data = await apiClient.getWeatherByCity(cityName);
      } else {
        throw new Error("No city specified");
      }

      setWeatherData(data);

      localStorage.setItem('currentCityId', data.city_id.toString());
      localStorage.setItem('selectedCityId', data.city_id.toString());

      if (isAuthenticated && data.city_id !== user?.favorite_city_id) {
        try {
          await apiClient.updateFavoriteCity(data.city_id);
        } catch (error) {
          console.error("Failed to update favorite city:", error);
        }
      }

    } catch (error) {
      console.error("Weather fetch error:", error);
      toast({
        title: "Failed to load weather data",
        description: "Please try selecting a different location.",
        variant: "destructive",
      });
      setShowLocationPicker(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;

    fetchWeatherData();
  }, [cityId, cityName, user?.favorite_city_id, authLoading]);

  useEffect(() => {
    if (!user?.auto_refresh_enabled || !weatherData) return;

    const interval = setInterval(() => {
      fetchWeatherData();
    }, AUTO_REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [user?.auto_refresh_enabled, weatherData, AUTO_REFRESH_INTERVAL]);

  useEffect(() => {
    if (user?.push_notifications_enabled) {
      requestNotificationPermission();
    }
  }, [user?.push_notifications_enabled]);

  const handleRefresh = () => {
    fetchWeatherData();
    toast({
      title: "🔄 Refreshing weather data",
      description: "Getting the latest information...",
    });
  };

  const displayTemperature = (celsius: number): string => {
    if (!user) return `${Math.round(celsius)}°C`;
    return convertAndFormatTemperature(celsius, 'celsius', user.temperature_unit, 0);
  };

  const handleLocationSelect = (city: any) => {
    setShowLocationPicker(false);
    navigate(`/dashboard?cityId=${city.id}&city=${encodeURIComponent(city.name)}`, { replace: true });
  };

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  const getTemperatureColor = (temp: number) => {
    if (temp > 30) return "text-orange-500";
    if (temp > 20) return "text-green-500";
    if (temp > 10) return "text-blue-500";
    return "text-blue-700";
  };

  if (!weatherData && !isLoading) {
    if (showLocationPicker) {
      return (
        <div className="min-h-screen bg-gradient-sky flex items-center justify-center p-4">
          <LocationPicker
            onLocationSelect={handleLocationSelect}
            onClose={() => navigate("/")}
            title="Choose Your Location"
          />
        </div>
      );
    }

    if (isAuthenticated && user?.favorite_city_id) {
      return (
        <div className="min-h-screen bg-gradient-sky flex items-center justify-center p-4">
          <div className="text-center text-white space-y-4">
            <div className="bg-white/20 backdrop-blur-sm rounded-full w-16 h-16 mx-auto flex items-center justify-center">
              <MapPin className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold mb-2">Unable to load weather data</h2>
              <p className="text-white/80 mb-4">
                There was an issue loading weather for your favorite location
              </p>
              <div className="space-y-2">
                <Button
                  onClick={() => setShowLocationPicker(true)}
                  className="bg-white/20 hover:bg-white/30 text-white border-white/30"
                >
                  <MapPin className="w-4 h-4 mr-2" />
                  Choose Location
                </Button>
                <br />
                <Button
                  onClick={handleRefresh}
                  variant="ghost"
                  className="text-white/70 hover:text-white hover:bg-white/10"
                >
                  Try Again
                </Button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-gradient-sky flex items-center justify-center p-4">
        <div className="text-center text-white">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto mb-4"></div>
          <p>Loading weather data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-sky p-4">
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center justify-between mb-6">
          <Button
            variant="glass"
            size="icon"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>

          <div className="text-center">
            <h1 className="text-white text-xl font-bold">Weather Watch</h1>
            {isAuthenticated && user && (
              <p className="text-white/70 text-sm">Welcome, {user.name}</p>
            )}
          </div>

          <div className="flex gap-1">
            {isAuthenticated && (
              <Button
                variant="glass"
                size="icon"
                onClick={() => setShowChatbot(true)}
                title="Weather Assistant"
              >
                <MessageCircle className="w-4 h-4" />
              </Button>
            )}
            <Button
              variant="glass"
              size="icon"
              onClick={() => setShowLocationPicker(true)}
              title="Change Location"
            >
              <MapPin className="w-4 h-4" />
            </Button>
            <Button
              variant="glass"
              size="icon"
              onClick={handleRefresh}
              disabled={isLoading}
              title="Refresh"
            >
              <RefreshCw className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
          <CardContent className="p-6 text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <MapPin className="w-5 h-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground">
                {weatherData?.city_name || cityName || "Loading..."}
              </h2>
            </div>
            <p className="text-muted-foreground">
              {weatherData?.country && `${weatherData.country} • `}
              Current conditions
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white/95 backdrop-blur-sm shadow-elevated">
          <CardContent className="p-8 text-center">
            <div className="flex items-center justify-center gap-3 mb-4">
              <Thermometer className={`w-8 h-8 ${getTemperatureColor(weatherData?.temperature || 0)}`} />
              <span className={`text-6xl font-bold ${getTemperatureColor(weatherData?.temperature || 0)}`}>
                {weatherData ? displayTemperature(weatherData.temperature) : '--'}
              </span>
            </div>
            <p className="text-xl text-muted-foreground">
              {weatherData?.sky_conditions || "Loading..."}
            </p>
            {weatherData?.feels_like && (
              <p className="text-sm text-muted-foreground mt-2">
                Feels like {Math.round(weatherData.feels_like)}°C
              </p>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4 text-center">
              <Droplets className="w-6 h-6 text-blue-500 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Humidity</p>
              <p className="text-lg font-bold">
                {weatherData ? Math.round(weatherData.humidity) : '--'}%
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4 text-center">
              <Wind className="w-6 h-6 text-gray-500 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Wind Speed</p>
              <p className="text-lg font-bold">
                {weatherData ? Math.round(weatherData.wind_speed) : '--'} km/h
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4 text-center">
              <Gauge className="w-6 h-6 text-purple-500 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Pressure</p>
              <p className="text-lg font-bold">
                {weatherData ? weatherData.pressure : '--'} hPa
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4 text-center">
              <Sun className="w-6 h-6 text-yellow-500 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">UV Index</p>
              <p className="text-lg font-bold">
                {weatherData?.uv_index || '--'}
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4 text-center">
              <Beaker className="w-6 h-6 text-green-500 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">pH Level</p>
              <p className="text-lg font-bold">
                {weatherData?.ph_level || '--'}
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4 text-center">
              <Waves className="w-6 h-6 text-blue-500 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Moisture</p>
              <p className="text-lg font-bold">
                {weatherData?.moisture ? `${weatherData.moisture}%` : '--'}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4 text-center">
              <Sun className="w-6 h-6 text-orange-400 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Sunrise</p>
              <p className="text-lg font-bold">
                {weatherData?.sunrise || '--'}
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white/95 backdrop-blur-sm shadow-soft">
            <CardContent className="p-4 text-center">
              <Sunset className="w-6 h-6 text-orange-600 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Sunset</p>
              <p className="text-lg font-bold">
                {weatherData?.sunset || '--'}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-3 pt-4">
          <Button
            variant="weather"
            size="lg"
            className="w-full"
            onClick={() => navigate(`/alerts?cityId=${weatherData?.city_id}`)}
          >
            <AlertTriangle className="w-5 h-5" />
            Weather Alerts
          </Button>
          
          <Button
            variant="weather"
            size="lg"
            className="w-full"
            onClick={() => navigate("/history")}
          >
            <BarChart3 className="w-5 h-5" />
            History & Charts
          </Button>

          <Button
            variant="weather"
            size="lg"
            className="w-full"
            onClick={() => navigate("/crop-recommendation")}
          >
            <Sprout className="w-5 h-5" />
            Crop Recommendation
          </Button>

          <Button
            variant="weather"
            size="lg"
            className="w-full"
            onClick={() => navigate("/plant-analyzer")}
          >
            <Microscope className="w-5 h-5" />
            Plant Disease Analyzer
          </Button>

          <Button
            variant="weather"
            size="lg"
            className="w-full"
            onClick={() => navigate("/map")}
          >
            <Map className="w-5 h-5" />
            Interactive Map
          </Button>

          <Button
            variant="weather"
            size="lg"
            className="w-full"
            onClick={() => navigate("/settings")}
          >
            <Settings className="w-5 h-5" />
            Settings
          </Button>
        </div>
      </div>

      {showChatbot && (
        <Chatbot
          isOpen={showChatbot}
          onClose={() => setShowChatbot(false)}
          cityId={weatherData?.city_id}
          cityName={weatherData?.city_name}
        />
      )}

      {showLocationPicker && (
        <LocationPicker
          onLocationSelect={handleLocationSelect}
          onClose={() => setShowLocationPicker(false)}
          title="Choose Your Location"
        />
      )}
    </div>
  );
};

export default Dashboard;
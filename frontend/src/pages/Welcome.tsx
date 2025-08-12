import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapPin, Search, Cloud, Sun, User, LogIn } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import LocationPicker from "@/components/LocationPicker";
import { apiClient, City } from "@/lib/api";

const Welcome = () => {
  const [city, setCity] = useState("");
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isAuthenticated, user } = useAuth();

  const handleLocationClick = async () => {
    try {
      toast({
        title: "📍 Getting your location",
        description: "Accessing your current location...",
      });

      const coords = await apiClient.getCurrentLocation();
      const locationInfo = await apiClient.getLocationByCoordinates(coords.lat, coords.lon);

      if (locationInfo.city) {
        navigate(`/dashboard?cityId=${locationInfo.city.id}&city=${encodeURIComponent(locationInfo.city.name)}`);
      }
    } catch (error) {
      console.error("Location error:", error);
      toast({
        title: "Location access failed",
        description: "Please try selecting a city manually or enable location permissions.",
        variant: "destructive",
      });
      setShowLocationPicker(true);
    }
  };

  const handleCitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!city.trim()) {
      toast({
        title: "Please enter a city name",
        variant: "destructive",
      });
      return;
    }

    try {
      toast({
        title: `🏙️ Searching for ${city}`,
        description: "Finding weather data...",
      });

      const weatherData = await apiClient.getWeatherByCity(city);
      navigate(`/dashboard?cityId=${weatherData.city_id}&city=${encodeURIComponent(weatherData.city_name)}`);
    } catch (error) {
      console.error("Weather fetch error:", error);
      toast({
        title: "City not found",
        description: "Please try a different city name or use the location picker.",
        variant: "destructive",
      });
      setShowLocationPicker(true);
    }
  };

  const handleLocationSelect = (selectedCity: City) => {
    setShowLocationPicker(false);
    navigate(`/dashboard?cityId=${selectedCity.id}&city=${encodeURIComponent(selectedCity.name)}`);
  };

  return (
    <div className="min-h-screen bg-gradient-sky flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-20 left-10 animate-float">
        <Cloud className="w-16 h-16 text-white/30" />
      </div>
      <div className="absolute top-32 right-16 animate-float" style={{ animationDelay: "1s" }}>
        <Sun className="w-12 h-12 text-accent/40" />
      </div>
      <div className="absolute bottom-32 left-20 animate-float" style={{ animationDelay: "2s" }}>
        <Cloud className="w-20 h-20 text-white/20" />
      </div>

      <div className="w-full max-w-md space-y-8 z-10">
        {isAuthenticated && (
          <div className="text-center">
            <p className="text-white/90 text-sm">
              Welcome back, <span className="font-medium">{user?.name}</span>! 👋
            </p>
          </div>
        )}

        <div className="text-center space-y-4">
          <div className="bg-white/20 backdrop-blur-sm rounded-full w-24 h-24 mx-auto flex items-center justify-center mb-6 animate-pulse-glow">
            <Cloud className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-2 tracking-tight">
            Weather Watch
          </h1>
          <p className="text-white/80 text-lg">
            Your smart weather assistant
          </p>
        </div>

        {!isAuthenticated && (
          <div className="flex gap-3">
            <Button
              onClick={() => navigate("/login")}
              variant="outline"
              className="flex-1 bg-white/10 border-white/30 text-white hover:bg-white/20"
            >
              <LogIn className="w-4 h-4 mr-2" />
              Sign In
            </Button>
            <Button
              onClick={() => navigate("/register")}
              variant="outline"
              className="flex-1 bg-white/10 border-white/30 text-white hover:bg-white/20"
            >
              <User className="w-4 h-4 mr-2" />
              Sign Up
            </Button>
          </div>
        )}

        <Card className="bg-white/10 backdrop-blur-sm border-white/20 p-6">
          <Button
            onClick={handleLocationClick}
            variant="location"
            size="lg"
            className="w-full text-lg py-6"
          >
            <MapPin className="w-6 h-6" />
            Use my location
          </Button>
        </Card>

        <Card className="bg-white/10 backdrop-blur-sm border-white/20 p-6">
          <form onSubmit={handleCitySubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-white/90 font-medium">
                Or enter a city manually
              </label>
              <Input
                type="text"
                placeholder="e.g., Montreal, Paris, Tokyo..."
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="bg-white/20 border-white/30 text-white placeholder:text-white/60 focus:bg-white/30 focus:border-white/50"
              />
            </div>
            <Button
              type="submit"
              variant="weather"
              size="lg"
              className="w-full text-lg py-6"
            >
              <Search className="w-5 h-5" />
              Get Weather
            </Button>
          </form>
        </Card>

        <div className="text-center">
          <Button
            onClick={() => setShowLocationPicker(true)}
            variant="ghost"
            className="text-white/80 hover:text-white hover:bg-white/10"
          >
            <Search className="w-4 h-4 mr-2" />
            Browse Cities
          </Button>
        </div>

        <div className="text-center">
          <p className="text-white/60 text-sm">
            Accurate weather data • Beautiful forecasts • Smart alerts
          </p>
        </div>
      </div>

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

export default Welcome;
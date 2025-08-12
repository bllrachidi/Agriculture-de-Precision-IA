import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, MapPin, Navigation, Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { apiClient, City } from "@/lib/api";
import LocationPicker from "@/components/LocationPicker";

const ChangeFavoriteCity = () => {
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleUseCurrentLocation = async () => {
    setIsGettingLocation(true);
    try {
      const coords = await apiClient.getCurrentLocation();
      
      const locationInfo = await apiClient.getLocationByCoordinates(coords.lat, coords.lon);
      
      if (locationInfo.city) {
        await handleLocationSelect(locationInfo.city);
      } else {
        throw new Error("Could not determine city from your location");
      }
    } catch (error) {
      console.error("Geolocation failed:", error);
      toast({
        title: "Location access failed",
        description: error instanceof Error ? error.message : "Could not access your location",
        variant: "destructive",
      });
      setShowLocationPicker(true);
    } finally {
      setIsGettingLocation(false);
    }
  };

  const handleLocationSelect = async (city: City) => {
    setIsUpdating(true);
    try {
      const updatedUser = await apiClient.updateFavoriteCity(city.id);
      updateUser(updatedUser);
      
      toast({
        title: "🏙️ Favorite city updated!",
        description: `${city.name} is now your default location`,
      });
      
      navigate(`/dashboard?cityId=${city.id}&city=${encodeURIComponent(city.name)}`, { replace: true });
    } catch (error) {
      console.error("Failed to update favorite city:", error);
      toast({
        title: "Failed to update favorite city",
        description: "Please try again",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-sky flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-white/10 backdrop-blur-sm border-white/20">
        <CardHeader className="text-center">
          <div className="flex items-center justify-between mb-4">
            <Button
              onClick={() => navigate('/settings')}
              variant="ghost"
              size="sm"
              className="text-white/70 hover:text-white hover:bg-white/10"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </div>
          
          <div className="bg-white/20 backdrop-blur-sm rounded-full w-16 h-16 mx-auto flex items-center justify-center mb-4">
            <MapPin className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-white text-xl">
            Change Favorite City
          </CardTitle>
          <p className="text-white/80 text-sm">
            {user?.favorite_city_id 
              ? "Update your default weather location"
              : "Set your default weather location"
            }
          </p>
        </CardHeader>

        <CardContent className="space-y-4">
          <Button
            onClick={handleUseCurrentLocation}
            disabled={isGettingLocation || isUpdating}
            className="w-full bg-white/20 hover:bg-white/30 text-white border-white/30"
            size="lg"
          >
            <Navigation className="w-4 h-4 mr-2" />
            {isGettingLocation ? "Getting location..." : "Use Current Location"}
          </Button>

          <Button
            onClick={() => setShowLocationPicker(true)}
            disabled={isUpdating}
            variant="outline"
            className="w-full bg-white/10 hover:bg-white/20 text-white border-white/30"
            size="lg"
          >
            <Search className="w-4 h-4 mr-2" />
            Browse Cities
          </Button>

          <Button
            onClick={() => navigate('/settings')}
            variant="ghost"
            className="w-full text-white/70 hover:text-white hover:bg-white/10"
            disabled={isUpdating}
          >
            Cancel
          </Button>

          {user?.favorite_city_id && (
            <p className="text-white/60 text-xs text-center">
              This will replace your current favorite city
            </p>
          )}
        </CardContent>
      </Card>

      {showLocationPicker && (
        <LocationPicker
          onLocationSelect={(city) => {
            setShowLocationPicker(false);
            handleLocationSelect(city);
          }}
          onClose={() => setShowLocationPicker(false)}
          title="Choose Your Favorite City"
        />
      )}

      {isUpdating && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 text-center text-white">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto mb-4"></div>
            <p>Updating your favorite city...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChangeFavoriteCity;

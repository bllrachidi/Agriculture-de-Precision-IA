import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MapPin, Navigation, Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { apiClient, City } from "@/lib/api";
import LocationPicker from "./LocationPicker";

interface LocationSetupProps {
  onComplete: (city: City) => void;
}

const LocationSetup: React.FC<LocationSetupProps> = ({ onComplete }) => {
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const { user, updateUser } = useAuth();
  const { toast } = useToast();

  const handleUseCurrentLocation = async () => {
    setIsGettingLocation(true);
    try {
      // Get current coordinates
      const coords = await apiClient.getCurrentLocation();
      
      // Get city information from coordinates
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
    try {
      // Update user's favorite city
      const updatedUser = await apiClient.updateFavoriteCity(city.id);
      updateUser(updatedUser);
      
      toast({
        title: "🏙️ Location set!",
        description: `${city.name} is now your default location`,
      });
      
      onComplete(city);
    } catch (error) {
      console.error("Failed to update favorite city:", error);
      toast({
        title: "Failed to save location",
        description: "Please try again",
        variant: "destructive",
      });
    }
  };

  const handleSkip = () => {
    // Create a default city object for skipping
    const defaultCity: City = {
      id: 2643743, // London
      name: "London",
      country: "GB",
      lat: 51.5074,
      lon: -0.1278
    };
    onComplete(defaultCity);
  };

  return (
    <div className="min-h-screen bg-gradient-sky flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-white/10 backdrop-blur-sm border-white/20">
        <CardHeader className="text-center">
          <div className="bg-white/20 backdrop-blur-sm rounded-full w-16 h-16 mx-auto flex items-center justify-center mb-4">
            <MapPin className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-white text-xl">
            Welcome, {user?.name}! 👋
          </CardTitle>
          <p className="text-white/80 text-sm">
            Let's set up your location to get personalized weather updates
          </p>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Current Location Button */}
          <Button
            onClick={handleUseCurrentLocation}
            disabled={isGettingLocation}
            className="w-full bg-white/20 hover:bg-white/30 text-white border-white/30"
            size="lg"
          >
            <Navigation className="w-4 h-4 mr-2" />
            {isGettingLocation ? "Getting location..." : "Use Current Location"}
          </Button>

          {/* Browse Cities Button */}
          <Button
            onClick={() => setShowLocationPicker(true)}
            variant="outline"
            className="w-full bg-white/10 hover:bg-white/20 text-white border-white/30"
            size="lg"
          >
            <Search className="w-4 h-4 mr-2" />
            Browse Cities
          </Button>

          {/* Skip Button */}
          <Button
            onClick={handleSkip}
            variant="ghost"
            className="w-full text-white/70 hover:text-white hover:bg-white/10"
          >
            Skip for now
          </Button>

          <p className="text-white/60 text-xs text-center">
            You can change your location anytime from the dashboard
          </p>
        </CardContent>
      </Card>

      {/* Location Picker Modal */}
      {showLocationPicker && (
        <LocationPicker
          onLocationSelect={(city) => {
            setShowLocationPicker(false);
            handleLocationSelect(city);
          }}
          onClose={() => setShowLocationPicker(false)}
          title="Choose Your Location"
        />
      )}
    </div>
  );
};

export default LocationSetup;

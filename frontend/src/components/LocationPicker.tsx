import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, Search, Loader2, Navigation } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiClient, City } from "@/lib/api";

interface LocationPickerProps {
  onLocationSelect: (city: City) => void;
  onClose?: () => void;
  title?: string;
}

const LocationPicker = ({ onLocationSelect, onClose, title = "Choose Your Location" }: LocationPickerProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<City[]>([]);
  const [popularCities, setPopularCities] = useState<City[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const { toast } = useToast();

  // Load popular cities on component mount
  useEffect(() => {
    loadPopularCities();
  }, []);

  // Search cities when query changes
  useEffect(() => {
    if (searchQuery.trim().length >= 2) {
      searchCities();
    } else {
      setSearchResults([]);
    }
  }, [searchQuery]);

  const loadPopularCities = async () => {
    try {
      const cities = await apiClient.getPopularLocations(12);
      setPopularCities(cities);
    } catch (error) {
      console.error("Failed to load popular cities:", error);
      // Fallback to some default cities
      setPopularCities([
        { id: 2643743, name: "London", country: "GB", lat: 51.5074, lon: -0.1278 },
        { id: 2988507, name: "Paris", country: "FR", lat: 48.8566, lon: 2.3522 },
        { id: 5128581, name: "New York", country: "US", lat: 40.7128, lon: -74.0060 },
        { id: 1850147, name: "Tokyo", country: "JP", lat: 35.6762, lon: 139.6503 },
      ]);
    }
  };

  const searchCities = async () => {
    if (isSearching) return;
    
    setIsSearching(true);
    try {
      const results = await apiClient.searchLocations(searchQuery, 8);
      setSearchResults(results);
    } catch (error) {
      console.error("Search failed:", error);
      toast({
        title: "Search failed",
        description: "Could not search for cities. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleUseCurrentLocation = async () => {
    setIsGettingLocation(true);
    try {
      // Get current coordinates
      const coords = await apiClient.getCurrentLocation();
      
      // Get city information from coordinates
      const locationInfo = await apiClient.getLocationByCoordinates(coords.lat, coords.lon);
      
      if (locationInfo.city) {
        onLocationSelect(locationInfo.city);
        toast({
          title: "📍 Location found",
          description: `Using ${locationInfo.city.name}, ${locationInfo.city.country}`,
        });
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
    } finally {
      setIsGettingLocation(false);
    }
  };

  const handleCitySelect = (city: City) => {
    onLocationSelect(city);
    toast({
      title: "🏙️ Location selected",
      description: `Selected ${city.name}, ${city.country}`,
    });
  };

  const CityCard = ({ city }: { city: City }) => (
    <Card 
      className="cursor-pointer hover:bg-accent/50 transition-colors"
      onClick={() => handleCitySelect(city)}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <MapPin className="w-4 h-4 text-muted-foreground" />
          <div>
            <p className="font-medium">{city.name}</p>
            <p className="text-sm text-muted-foreground">{city.country}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-md max-h-[80vh] overflow-hidden">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">{title}</CardTitle>
            {onClose && (
              <Button variant="ghost" size="sm" onClick={onClose}>
                ✕
              </Button>
            )}
          </div>
        </CardHeader>
        
        <CardContent className="space-y-4 overflow-y-auto">
          {/* Current Location Button */}
          <Button
            onClick={handleUseCurrentLocation}
            disabled={isGettingLocation}
            variant="outline"
            className="w-full"
          >
            {isGettingLocation ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Navigation className="w-4 h-4 mr-2" />
            )}
            Use Current Location
          </Button>

          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search for a city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
            {isSearching && (
              <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 animate-spin" />
            )}
          </div>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">Search Results</h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {searchResults.map((city) => (
                  <CityCard key={`search-${city.id}`} city={city} />
                ))}
              </div>
            </div>
          )}

          {/* Popular Cities */}
          {searchQuery.trim().length < 2 && popularCities.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">Popular Cities</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {popularCities.map((city) => (
                  <CityCard key={`popular-${city.id}`} city={city} />
                ))}
              </div>
            </div>
          )}

          {/* No Results */}
          {searchQuery.trim().length >= 2 && searchResults.length === 0 && !isSearching && (
            <div className="text-center py-8 text-muted-foreground">
              <MapPin className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No cities found for "{searchQuery}"</p>
              <p className="text-sm">Try a different search term</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default LocationPicker;

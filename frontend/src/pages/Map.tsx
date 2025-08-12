import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Layers, Search, Navigation, Crosshair, Cloud, Thermometer } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { apiClient } from '../lib/api';
import { toast } from 'sonner';

// Leaflet types
declare global {
  interface Window {
    L: any;
  }
}

interface WeatherData {
  temperature: number;
  description: string;
  humidity: number;
  windSpeed: number;
  city: string;
  country: string;
}

const Map: React.FC = () => {
  const navigate = useNavigate();
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<{lat: number, lng: number, name: string} | null>(null);
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [mapLayer, setMapLayer] = useState<'osm' | 'satellite'>('osm');

  useEffect(() => {
    const loadLeaflet = async () => {
      if (!document.querySelector('link[href*="leaflet.css"]')) {
        const cssLink = document.createElement('link');
        cssLink.rel = 'stylesheet';
        cssLink.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(cssLink);
      }

      if (!document.querySelector('link[href*="Control.Geocoder.css"]')) {
        const geocoderCss = document.createElement('link');
        geocoderCss.rel = 'stylesheet';
        geocoderCss.href = 'https://unpkg.com/leaflet-control-geocoder/dist/Control.Geocoder.css';
        document.head.appendChild(geocoderCss);
      }

      if (!window.L) {
        await new Promise((resolve) => {
          const script = document.createElement('script');
          script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
          script.onload = resolve;
          document.head.appendChild(script);
        });
      }

      if (!window.L?.Control?.Geocoder) {
        await new Promise((resolve) => {
          const geocoderScript = document.createElement('script');
          geocoderScript.src = 'https://unpkg.com/leaflet-control-geocoder/dist/Control.Geocoder.js';
          geocoderScript.onload = resolve;
          document.head.appendChild(geocoderScript);
        });
      }

      initializeMap();
    };

    loadLeaflet();

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
      }
    };
  }, []);

  const initializeMap = () => {
    if (!mapRef.current || !window.L) return;

    try {
      const map = window.L.map(mapRef.current).setView([34.020882, -6.841650], 6);
      mapInstanceRef.current = map;

      const osmLayer = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
      });

      const satelliteLayer = window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: '© Esri, Maxar, Earthstar Geographics',
        maxZoom: 19
      });

      osmLayer.addTo(map);

      map.osmLayer = osmLayer;
      map.satelliteLayer = satelliteLayer;

      if (window.L.Control?.Geocoder) {
        const geocoder = window.L.Control.geocoder({
          defaultMarkGeocode: false,
          placeholder: 'Search for a location...',
          errorMessage: 'Location not found'
        }).on('markgeocode', function(e: any) {
          const { center, name } = e.geocode;
          handleLocationSelect(center.lat, center.lng, name);
        }).addTo(map);
      }

      map.on('click', (e: any) => {
        const { lat, lng } = e.latlng;
        handleLocationSelect(lat, lng, `${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      });

      const currentLocationControl = window.L.control({ position: 'topright' });
      currentLocationControl.onAdd = function() {
        const div = window.L.DomUtil.create('div', 'leaflet-bar leaflet-control leaflet-control-custom');
        div.innerHTML = '<button style="background: white; border: none; width: 30px; height: 30px; cursor: pointer; border-radius: 2px;" title="Current Location">📍</button>';
        div.onclick = getCurrentLocation;
        return div;
      };
      currentLocationControl.addTo(map);

      setIsLoading(false);
    } catch (error) {
      console.error('Error initializing map:', error);
      setIsLoading(false);
      toast.error('Failed to load map');
    }
  };

  const handleLocationSelect = async (lat: number, lng: number, name: string) => {
    if (!mapInstanceRef.current) return;

    markersRef.current.forEach(marker => mapInstanceRef.current.removeLayer(marker));
    markersRef.current = [];

    const marker = window.L.marker([lat, lng])
      .addTo(mapInstanceRef.current)
      .bindPopup(`<strong>${name}</strong><br>Lat: ${lat.toFixed(4)}<br>Lng: ${lng.toFixed(4)}`)
      .openPopup();

    markersRef.current.push(marker);

    mapInstanceRef.current.setView([lat, lng], 13);

    setSelectedLocation({ lat, lng, name });

    try {
      const weather = await apiClient.getWeatherByCoordinates(lat, lng);
      setWeatherData(weather);
    } catch (error) {
      console.error('Error fetching weather:', error);
      toast.error('Failed to fetch weather data for this location');
    }
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        handleLocationSelect(latitude, longitude, 'Current Location');
      },
      (error) => {
        console.error('Geolocation error:', error);
        toast.error('Unable to get your current location');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const switchMapLayer = (layer: 'osm' | 'satellite') => {
    if (!mapInstanceRef.current) return;

    const map = mapInstanceRef.current;
    
    if (mapLayer === 'osm') {
      map.removeLayer(map.osmLayer);
    } else {
      map.removeLayer(map.satelliteLayer);
    }

    if (layer === 'osm') {
      map.addLayer(map.osmLayer);
    } else {
      map.addLayer(map.satelliteLayer);
    }

    setMapLayer(layer);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`);
      const results = await response.json();

      if (results.length > 0) {
        const result = results[0];
        const lat = parseFloat(result.lat);
        const lng = parseFloat(result.lon);
        handleLocationSelect(lat, lng, result.display_name);
        setSearchQuery('');
      } else {
        toast.error('Location not found');
      }
    } catch (error) {
      console.error('Search error:', error);
      toast.error('Search failed');
    }
  };

  const saveLocation = async () => {
    if (!selectedLocation) return;

    try {
      await apiClient.addFavoriteLocation({
        name: selectedLocation.name,
        latitude: selectedLocation.lat,
        longitude: selectedLocation.lng
      });

      toast.success('Location saved to favorites!');
    } catch (error) {
      console.error('Error saving location:', error);
      toast.error('Failed to save location');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(-1)}
                className="flex items-center space-x-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </Button>
              <div className="flex items-center space-x-2">
                <MapPin className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                  Interactive Map
                </h1>
              </div>
            </div>

            <div className="flex items-center space-x-2 max-w-md w-full">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  type="text"
                  placeholder="Search for a location..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10"
                />
              </div>
              <Button onClick={handleSearch} size="sm">
                Search
              </Button>
            </div>

            <div className="flex items-center space-x-2">
              <Button
                variant={mapLayer === 'osm' ? 'default' : 'outline'}
                size="sm"
                onClick={() => switchMapLayer('osm')}
              >
                <Layers className="w-4 h-4 mr-1" />
                Street
              </Button>
              <Button
                variant={mapLayer === 'satellite' ? 'default' : 'outline'}
                size="sm"
                onClick={() => switchMapLayer('satellite')}
              >
                <Layers className="w-4 h-4 mr-1" />
                Satellite
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={getCurrentLocation}
                title="Get Current Location"
              >
                <Navigation className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-3">
            <Card className="overflow-hidden">
              <CardContent className="p-0">
                <div className="relative">
                  <div
                    ref={mapRef}
                    className="w-full h-[600px] bg-gray-100 dark:bg-gray-800"
                  />
                  {isLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-gray-800/80">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Loading map...</p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            {weatherData && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Cloud className="w-5 h-5" />
                    <span>Weather</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center">
                    <div className="flex items-center justify-center space-x-2 mb-2">
                      <Thermometer className="w-5 h-5 text-orange-500" />
                      <span className="text-2xl font-bold text-gray-900 dark:text-white">
                        {weatherData.temperature}°C
                      </span>
                    </div>
                    <p className="text-gray-600 dark:text-gray-400 capitalize">
                      {weatherData.description}
                    </p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600 dark:text-gray-400">Humidity</p>
                      <p className="font-medium">{weatherData.humidity}%</p>
                    </div>
                    <div>
                      <p className="text-gray-600 dark:text-gray-400">Wind</p>
                      <p className="font-medium">{weatherData.windSpeed} km/h</p>
                    </div>
                  </div>

                  <Badge variant="secondary" className="w-full justify-center">
                    {weatherData.city}, {weatherData.country}
                  </Badge>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">How to use</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-gray-600 dark:text-gray-400 space-y-2">
                <p>• Click anywhere on the map to select a location</p>
                <p>• Use the search bar to find specific places</p>
                <p>• Switch between street and satellite views</p>
                <p>• Click the navigation button for your current location</p>
                <p>• Save interesting locations to your favorites</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Map;

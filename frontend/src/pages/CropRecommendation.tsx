import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Sprout, MapPin, Beaker, Thermometer, Droplets, Zap, CloudRain } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

interface CropRecommendation {
  recommended_crop: string;
  confidence: number;
  all_probabilities: Record<string, number>;
  features_used: {
    N: number;
    P: number;
    K: number;
    temperature: number;
    humidity: number;
    ph: number;
    rainfall: number;
  };
}

const CropRecommendation: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [availableCrops, setAvailableCrops] = useState<string[]>([]);
  const [recommendation, setRecommendation] = useState<CropRecommendation | null>(null);
  
  const [formData, setFormData] = useState({
    N: '',
    P: '',
    K: '',
    temperature: '',
    humidity: '',
    ph: '',
    rainfall: '',
  });

  useEffect(() => {
    loadAvailableCrops();
  }, []);

  const loadAvailableCrops = async () => {
    try {
      const data = await apiClient.getAvailableCrops();
      setAvailableCrops(data.crops);
    } catch (error) {
      console.error('Failed to load available crops:', error);
      toast.error('Failed to load available crops');
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const requestData: any = {
        N: parseFloat(formData.N),
        P: parseFloat(formData.P),
        K: parseFloat(formData.K),
        manual: manualMode,
      };

      if (manualMode) {
        requestData.temperature = parseFloat(formData.temperature);
        requestData.humidity = parseFloat(formData.humidity);
        requestData.ph = parseFloat(formData.ph);
        requestData.rainfall = parseFloat(formData.rainfall);
      } else {
      }

      const result = await apiClient.getCropRecommendation(requestData);
      setRecommendation(result);
      toast.success(`Recommended crop: ${result.recommended_crop}`);
    } catch (error: any) {
      console.error('Crop recommendation failed:', error);
      toast.error(error.message || 'Failed to get crop recommendation');
    } finally {
      setLoading(false);
    }
  };

  const isFormValid = () => {
    const requiredFields = ['N', 'P', 'K'];
    const basicValid = requiredFields.every(field => formData[field as keyof typeof formData]);
    
    if (manualMode) {
      const manualFields = ['temperature', 'humidity', 'ph', 'rainfall'];
      return basicValid && manualFields.every(field => formData[field as keyof typeof formData]);
    }
    
    return basicValid;
  };

  const getCropIcon = (crop: string) => {
    const icons: Record<string, string> = {
      rice: '🌾',
      wheat: '🌾',
      corn: '🌽',
      cotton: '🌿',
      sugarcane: '🎋',
      coffee: '☕',
      banana: '🍌',
      apple: '🍎',
      orange: '🍊',
      coconut: '🥥',
      default: '🌱'
    };
    return icons[crop.toLowerCase()] || icons.default;
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          🌾 Crop Recommendation System
        </h1>
        <p className="text-gray-600 dark:text-gray-300">
          Get AI-powered crop recommendations based on soil nutrients and environmental conditions
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Beaker className="h-5 w-5" />
              Soil & Environmental Data
            </CardTitle>
            <CardDescription>
              Enter soil nutrient values and environmental conditions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="flex items-center gap-2">
                  <Label htmlFor="manual-mode">Manual Input Mode</Label>
                  <Switch
                    id="manual-mode"
                    checked={manualMode}
                    onCheckedChange={setManualMode}
                  />
                </div>
                <Badge variant={manualMode ? "default" : "secondary"}>
                  {manualMode ? "Manual" : "Auto"}
                </Badge>
              </div>

              <div className="space-y-3">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <Zap className="h-4 w-4" />
                  Soil Nutrients (Required)
                </Label>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="N" className="text-xs">Nitrogen (N)</Label>
                    <Input
                      id="N"
                      type="number"
                      placeholder="0-200"
                      value={formData.N}
                      onChange={(e) => handleInputChange('N', e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="P" className="text-xs">Phosphorus (P)</Label>
                    <Input
                      id="P"
                      type="number"
                      placeholder="0-150"
                      value={formData.P}
                      onChange={(e) => handleInputChange('P', e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="K" className="text-xs">Potassium (K)</Label>
                    <Input
                      id="K"
                      type="number"
                      placeholder="0-200"
                      value={formData.K}
                      onChange={(e) => handleInputChange('K', e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              <Separator />

              {manualMode ? (
                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Thermometer className="h-4 w-4" />
                    Environmental Conditions (Manual)
                  </Label>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="temperature" className="text-xs">Temperature (°C)</Label>
                      <Input
                        id="temperature"
                        type="number"
                        step="0.1"
                        placeholder="15-35"
                        value={formData.temperature}
                        onChange={(e) => handleInputChange('temperature', e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="humidity" className="text-xs">Humidity (%)</Label>
                      <Input
                        id="humidity"
                        type="number"
                        step="0.1"
                        placeholder="40-90"
                        value={formData.humidity}
                        onChange={(e) => handleInputChange('humidity', e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="ph" className="text-xs">pH Level</Label>
                      <Input
                        id="ph"
                        type="number"
                        step="0.1"
                        placeholder="5.5-8.5"
                        value={formData.ph}
                        onChange={(e) => handleInputChange('ph', e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="rainfall" className="text-xs">Rainfall (mm)</Label>
                      <Input
                        id="rainfall"
                        type="number"
                        step="0.1"
                        placeholder="50-300"
                        value={formData.rainfall}
                        onChange={(e) => handleInputChange('rainfall', e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Location (Automatic)
                  </Label>
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <p className="text-sm text-blue-700 dark:text-blue-300">
                      {user?.favorite_city_name ? (
                        <>
                          <strong>Using your favorite city:</strong> {user.favorite_city_name}
                          {user.favorite_city_country && `, ${user.favorite_city_country}`}
                        </>
                      ) : (
                        <>
                          <strong>No favorite city set.</strong> Weather data will be generated randomly.
                          <br />
                          <span className="text-xs">Set your favorite city in Settings to get real weather data.</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>
              )}

              <Button 
                type="submit" 
                className="w-full" 
                disabled={!isFormValid() || loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Getting Recommendation...
                  </>
                ) : (
                  <>
                    <Sprout className="mr-2 h-4 w-4" />
                    Get Crop Recommendation
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Available Crops</CardTitle>
              <CardDescription>
                {availableCrops.length} crops in our database
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {availableCrops.map((crop) => (
                  <Badge key={crop} variant="outline" className="text-xs">
                    {getCropIcon(crop)} {crop}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {recommendation && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sprout className="h-5 w-5 text-green-600" />
                  Recommendation Result
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center p-6 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div className="text-4xl mb-2">
                    {getCropIcon(recommendation.recommended_crop)}
                  </div>
                  <h3 className="text-2xl font-bold text-green-800 dark:text-green-200 capitalize">
                    {recommendation.recommended_crop}
                  </h3>
                  <p className="text-green-600 dark:text-green-400">
                    Confidence: {recommendation.confidence.toFixed(1)}%
                  </p>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Conditions Analyzed:</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="flex justify-between">
                      <span>Nitrogen (N):</span>
                      <span>{recommendation.features_used.N}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Phosphorus (P):</span>
                      <span>{recommendation.features_used.P}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Potassium (K):</span>
                      <span>{recommendation.features_used.K}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Temperature:</span>
                      <span>{recommendation.features_used.temperature}°C</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Humidity:</span>
                      <span>{recommendation.features_used.humidity}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>pH Level:</span>
                      <span>{recommendation.features_used.ph}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Rainfall:</span>
                      <span>{recommendation.features_used.rainfall}mm</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">All Crop Probabilities:</h4>
                  <div className="space-y-1">
                    {Object.entries(recommendation.all_probabilities)
                      .sort(([,a], [,b]) => b - a)
                      .slice(0, 5)
                      .map(([crop, probability]) => (
                        <div key={crop} className="flex items-center justify-between text-sm">
                          <span className="capitalize flex items-center gap-1">
                            {getCropIcon(crop)} {crop}
                          </span>
                          <div className="flex items-center gap-2">
                            <div className="w-20 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                              <div
                                className="bg-green-500 h-2 rounded-full"
                                style={{ width: `${probability}%` }}
                              />
                            </div>
                            <span className="w-12 text-right">{probability.toFixed(1)}%</span>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Alert>
            <Sprout className="h-4 w-4" />
            <AlertDescription>
              <strong>Tips:</strong> NPK values typically range 0-200. Use manual mode for precise control, 
              or auto mode to fetch weather data automatically. Environmental conditions will be generated 
              randomly if no location is provided.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    </div>
  );
};

export default CropRecommendation;

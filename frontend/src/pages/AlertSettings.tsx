import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiClient } from "@/lib/api";
import { ArrowLeft, Save, RotateCcw } from "lucide-react";

const AlertSettings = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [thresholds, setThresholds] = useState<any>({});

  useEffect(() => {
    const fetchThresholds = async () => {
      try {
        const data = await apiClient.getAlertThresholds();
        setThresholds(data);
      } catch (error) {
        console.error('Failed to fetch thresholds:', error);
        toast({
          title: "Erreur",
          description: "Impossible de charger les seuils d'alerte",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchThresholds();
  }, [toast]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.updateAlertThresholds(thresholds);
      toast({
        title: "Succès",
        description: "Seuils d'alerte mis à jour avec succès",
      });
    } catch (error) {
      console.error('Failed to update thresholds:', error);
      toast({
        title: "Erreur",
        description: "Impossible de sauvegarder les seuils",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setThresholds({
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
    });
  };

  const updateThreshold = (key: string, value: string) => {
    setThresholds((prev: any) => ({
      ...prev,
      [key]: parseFloat(value) || 0
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-center h-64">
            <div className="text-lg">Chargement des paramètres...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(-1)}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour
          </Button>
          <h1 className="text-2xl font-bold text-gray-800">
            Paramètres des Alertes
          </h1>
        </div>

        <div className="flex gap-2 mb-6">
          <Button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {saving ? "Sauvegarde..." : "Sauvegarder"}
          </Button>
          <Button
            variant="outline"
            onClick={handleReset}
            className="flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Réinitialiser
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                🌡️ Température
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="temp_high_critical">Critique (°C)</Label>
                <Input
                  id="temp_high_critical"
                  type="number"
                  step="0.1"
                  value={thresholds.temp_high_critical || ''}
                  onChange={(e) => updateThreshold('temp_high_critical', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="temp_high_warning">Élevée (°C)</Label>
                <Input
                  id="temp_high_warning"
                  type="number"
                  step="0.1"
                  value={thresholds.temp_high_warning || ''}
                  onChange={(e) => updateThreshold('temp_high_warning', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="temp_low_critical">Gel (°C)</Label>
                <Input
                  id="temp_low_critical"
                  type="number"
                  step="0.1"
                  value={thresholds.temp_low_critical || ''}
                  onChange={(e) => updateThreshold('temp_low_critical', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                💧 Humidité
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="humidity_low_critical">Très sec (%)</Label>
                <Input
                  id="humidity_low_critical"
                  type="number"
                  step="0.1"
                  value={thresholds.humidity_low_critical || ''}
                  onChange={(e) => updateThreshold('humidity_low_critical', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="humidity_low_warning">Sec (%)</Label>
                <Input
                  id="humidity_low_warning"
                  type="number"
                  step="0.1"
                  value={thresholds.humidity_low_warning || ''}
                  onChange={(e) => updateThreshold('humidity_low_warning', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="humidity_high_warning">Très humide (%)</Label>
                <Input
                  id="humidity_high_warning"
                  type="number"
                  step="0.1"
                  value={thresholds.humidity_high_warning || ''}
                  onChange={(e) => updateThreshold('humidity_high_warning', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                💨 Vent
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="wind_critical">Violent (km/h)</Label>
                <Input
                  id="wind_critical"
                  type="number"
                  step="0.1"
                  value={thresholds.wind_critical || ''}
                  onChange={(e) => updateThreshold('wind_critical', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="wind_high">Fort (km/h)</Label>
                <Input
                  id="wind_high"
                  type="number"
                  step="0.1"
                  value={thresholds.wind_high || ''}
                  onChange={(e) => updateThreshold('wind_high', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="wind_moderate">Modéré (km/h)</Label>
                <Input
                  id="wind_moderate"
                  type="number"
                  step="0.1"
                  value={thresholds.wind_moderate || ''}
                  onChange={(e) => updateThreshold('wind_moderate', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* UV Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                ☀️ Indice UV
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="uv_extreme">Extrême</Label>
                <Input
                  id="uv_extreme"
                  type="number"
                  step="0.1"
                  value={thresholds.uv_extreme || ''}
                  onChange={(e) => updateThreshold('uv_extreme', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="uv_very_high">Très élevé</Label>
                <Input
                  id="uv_very_high"
                  type="number"
                  step="0.1"
                  value={thresholds.uv_very_high || ''}
                  onChange={(e) => updateThreshold('uv_very_high', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="uv_high">Élevé</Label>
                <Input
                  id="uv_high"
                  type="number"
                  step="0.1"
                  value={thresholds.uv_high || ''}
                  onChange={(e) => updateThreshold('uv_high', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AlertSettings;

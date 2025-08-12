import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { 
  Loader2, 
  Upload, 
  Camera, 
  Leaf, 
  AlertTriangle, 
  CheckCircle, 
  Info,
  X,
  Eye,
  Microscope
} from 'lucide-react';
import { apiClient } from '@/lib/api';
import { toast } from 'sonner';

interface PlantAnalysis {
  predicted_class: string;
  confidence: number;
  plant_type: string;
  condition: string;
  recommendation: {
    treatment: string;
    severity: string;
    prevention: string;
  };
  top_predictions: Array<{
    class: string;
    confidence: number;
    plant: string;
    condition: string;
  }>;
  analysis_timestamp: string;
}

interface PlantClass {
  class_name: string;
  plant_type: string;
  condition: string;
  is_healthy: boolean;
}

const PlantAnalyzer: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<PlantAnalysis | null>(null);
  const [availableClasses, setAvailableClasses] = useState<PlantClass[]>([]);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadAvailableClasses();
  }, []);

  const loadAvailableClasses = async () => {
    try {
      const data = await apiClient.getPlantClasses();
      setAvailableClasses(data.classes);
    } catch (error) {
      console.error('Failed to load plant classes:', error);
      toast.error('Failed to load plant classes');
    }
  };

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file');
      return;
    }

    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      toast.error('Image size must be less than 10MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      setSelectedImage(e.target?.result as string);
    };
    reader.readAsDataURL(file);

    analyzeImage(file);
  };

  const analyzeImage = async (file: File) => {
    setLoading(true);
    setAnalysis(null);

    try {
      const result = await apiClient.analyzePlantImage(file);
      setAnalysis(result);
      
      const severityMessage = result.recommendation.severity === 'severe' ? 
        'Severe condition detected!' : 
        result.recommendation.severity === 'moderate' ? 
        'Moderate condition detected' : 
        result.condition === 'healthy' ? 
        'Plant appears healthy!' : 
        'Analysis completed';
      
      toast.success(severityMessage);
    } catch (error: any) {
      console.error('Plant analysis failed:', error);
      toast.error(error.message || 'Failed to analyze plant image');
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'severe': return 'text-red-600 bg-red-50 border-red-200';
      case 'moderate': return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'mild': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'none': return 'text-green-600 bg-green-50 border-green-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'severe': return <AlertTriangle className="h-4 w-4" />;
      case 'moderate': return <Info className="h-4 w-4" />;
      case 'mild': return <Info className="h-4 w-4" />;
      case 'none': return <CheckCircle className="h-4 w-4" />;
      default: return <Info className="h-4 w-4" />;
    }
  };

  const getConditionEmoji = (condition: string) => {
    if (condition.toLowerCase().includes('healthy')) return '🌱';
    if (condition.toLowerCase().includes('blight')) return '🍂';
    if (condition.toLowerCase().includes('rust')) return '🦠';
    if (condition.toLowerCase().includes('spot')) return '🔴';
    if (condition.toLowerCase().includes('rot')) return '🟤';
    if (condition.toLowerCase().includes('virus')) return '🦠';
    if (condition.toLowerCase().includes('mold')) return '🟢';
    return '🌿';
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          🌱 Plant Disease Analyzer
        </h1>
        <p className="text-gray-600 dark:text-gray-300">
          AI-powered plant disease detection and treatment recommendations
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Image Upload Section */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Camera className="h-5 w-5" />
                Upload Plant Image
              </CardTitle>
              <CardDescription>
                Upload a clear image of your plant for disease analysis
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                  dragActive
                    ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-300 dark:border-gray-600 hover:border-gray-400'
                }`}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
              >
                {selectedImage ? (
                  <div className="space-y-4">
                    <div className="relative">
                      <img
                        src={selectedImage}
                        alt="Selected plant"
                        className="max-w-full max-h-64 mx-auto rounded-lg shadow-md"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => {
                          setSelectedImage(null);
                          setAnalysis(null);
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    {loading && (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Analyzing plant...</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <Upload className="h-12 w-12 mx-auto text-gray-400" />
                    <div>
                      <p className="text-lg font-medium">Drop your plant image here</p>
                      <p className="text-sm text-gray-500">or click to browse</p>
                    </div>
                    <Button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Upload className="mr-2 h-4 w-4" />
                          Select Image
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
              
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelect(file);
                }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Supported Plants</CardTitle>
              <CardDescription>
                {availableClasses.length} plant conditions supported
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {Array.from(new Set(availableClasses.map(c => c.plant_type))).map((plantType) => (
                  <Badge key={plantType} variant="outline" className="mr-2 mb-2">
                    🌿 {plantType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {analysis && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Microscope className="h-5 w-5 text-blue-600" />
                    Analysis Result
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center p-6 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <div className="text-4xl mb-2">
                      {getConditionEmoji(analysis.condition)}
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                      {analysis.plant_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    </h3>
                    <p className="text-lg text-gray-600 dark:text-gray-300 capitalize">
                      {analysis.condition.replace(/_/g, ' ')}
                    </p>
                    <div className="mt-2">
                      <Badge 
                        className={`${getSeverityColor(analysis.recommendation.severity)} border`}
                      >
                        {getSeverityIcon(analysis.recommendation.severity)}
                        <span className="ml-1 capitalize">{analysis.recommendation.severity}</span>
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-500 mt-2">
                      Confidence: {analysis.confidence.toFixed(1)}%
                    </p>
                  </div>

                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span>Confidence Level</span>
                      <span>{analysis.confidence.toFixed(1)}%</span>
                    </div>
                    <Progress value={analysis.confidence} className="h-2" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Leaf className="h-5 w-5 text-green-600" />
                    Treatment Recommendations
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-medium text-green-800 dark:text-green-200 mb-2">
                      🩺 Treatment
                    </h4>
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                      {analysis.recommendation.treatment}
                    </p>
                  </div>
                  
                  <Separator />
                  
                  <div>
                    <h4 className="font-medium text-blue-800 dark:text-blue-200 mb-2">
                      🛡️ Prevention
                    </h4>
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                      {analysis.recommendation.prevention}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Eye className="h-5 w-5" />
                    Alternative Diagnoses
                  </CardTitle>
                  <CardDescription>
                    Other possible conditions detected
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {analysis.top_predictions.slice(0, 3).map((pred, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                        <div className="flex items-center gap-3">
                          <span className="text-lg">{getConditionEmoji(pred.condition)}</span>
                          <div>
                            <p className="font-medium text-sm">
                              {pred.plant.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                            </p>
                            <p className="text-xs text-gray-500 capitalize">
                              {pred.condition.replace(/_/g, ' ')}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">{pred.confidence.toFixed(1)}%</p>
                          <div className="w-16 bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 mt-1">
                            <div
                              className="bg-blue-500 h-1.5 rounded-full"
                              style={{ width: `${pred.confidence}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          <Alert>
            <Leaf className="h-4 w-4" />
            <AlertDescription>
              <strong>Tips:</strong> For best results, upload clear, well-lit images of affected plant parts. 
              The AI can detect diseases in tomatoes, potatoes, corn, apples, grapes, peppers, strawberries, 
              peaches, and oranges. Early detection leads to better treatment outcomes.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    </div>
  );
};

export default PlantAnalyzer;

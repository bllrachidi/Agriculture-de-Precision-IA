"""
Irrigation Prediction Service
Use the trained ML model to make irrigation recommendations
"""
import joblib
import pickle
import numpy as np
import pandas as pd
from typing import Dict, List, Tuple, Optional
import os
class IrrigationPredictor:
    """
    Irrigation ML Model Predictor
    Uses trained Gaussian Naive Bayes model to predict irrigation needs
    based on moisture and temperature data.
    """
    def __init__(self, model_path: str = 'models/irrigation_model.joblib'):
        """
        Initialize the predictor with trained model
        Args:
            model_path: Path to the saved model file
        """
        self.model_path = model_path
        self.model = None
        self.feature_names = None
        self.metadata = None
        self.load_model()
    def load_model(self):
        """Load the trained model and metadata"""
        try:
            if not os.path.exists(self.model_path):
                raise FileNotFoundError(f"Model file not found: {self.model_path}")
            self.model = joblib.load(self.model_path)
            print(f"✅ Model loaded from: {self.model_path}")
            feature_path = 'models/feature_names.pkl'
            if os.path.exists(feature_path):
                with open(feature_path, 'rb') as f:
                    self.feature_names = pickle.load(f)
                print(f"✅ Feature names loaded: {self.feature_names}")
            metadata_path = 'models/model_metadata.pkl'
            if os.path.exists(metadata_path):
                with open(metadata_path, 'rb') as f:
                    self.metadata = pickle.load(f)
                print(f"✅ Model metadata loaded")
                print(f"   - Model type: {self.metadata.get('model_type')}")
                print(f"   - Test accuracy: {self.metadata.get('test_accuracy', 0):.1f}%")
        except Exception as e:
            print(f"❌ Error loading model: {e}")
            raise
    def predict_irrigation(self, moisture: float, temperature: float) -> Dict:
        """
        Predict irrigation recommendation
        Args:
            moisture: Soil moisture level (0-1000+ range)
            temperature: Temperature in Celsius
        Returns:
            Dict with prediction results
        """
        if self.model is None:
            raise RuntimeError("Model not loaded. Call load_model() first.")
        if self.feature_names:
            import pandas as pd
            input_df = pd.DataFrame([[moisture, temperature]], columns=self.feature_names)
            input_data = input_df
        else:
            input_data = np.array([[moisture, temperature]])
        prediction = self.model.predict(input_data)[0]
        probabilities = self.model.predict_proba(input_data)[0]
        confidence = probabilities[prediction] * 100
        recommendation = "Turn ON irrigation pump" if prediction == 1 else "Keep irrigation pump OFF"
        risk_level = self._assess_risk(moisture, temperature, confidence)
        return {
            'prediction': int(prediction),
            'recommendation': recommendation,
            'confidence': round(confidence, 1),
            'risk_level': risk_level,
            'input_data': {
                'moisture': moisture,
                'temperature': temperature
            },
            'probabilities': {
                'pump_off': round(probabilities[0] * 100, 1),
                'pump_on': round(probabilities[1] * 100, 1)
            }
        }
    def predict_batch(self, data: List[Tuple[float, float]]) -> List[Dict]:
        """
        Predict irrigation for multiple data points
        Args:
            data: List of (moisture, temperature) tuples
        Returns:
            List of prediction dictionaries
        """
        results = []
        for moisture, temp in data:
            result = self.predict_irrigation(moisture, temp)
            results.append(result)
        return results
    def _assess_risk(self, moisture: float, temperature: float, confidence: float) -> str:
        """
        Assess risk level based on conditions and confidence
        Args:
            moisture: Soil moisture level
            temperature: Temperature in Celsius
            confidence: Model confidence percentage
        Returns:
            Risk level string
        """
        if confidence < 70:
            return "HIGH_RISK"
        if temperature > 35 or temperature < 5:
            return "MEDIUM_RISK"
        if moisture < 200 or moisture > 900:
            return "MEDIUM_RISK"
        return "LOW_RISK"
    def get_model_info(self) -> Dict:
        """Get information about the loaded model"""
        if self.metadata is None:
            return {"error": "No metadata available"}
        return {
            "model_type": self.metadata.get('model_type', 'Unknown'),
            "features": self.metadata.get('features', []),
            "train_accuracy": self.metadata.get('train_accuracy', 0),
            "test_accuracy": self.metadata.get('test_accuracy', 0),
            "dataset_size": self.metadata.get('dataset_size', 0),
            "training_date": self.metadata.get('training_date', 'Unknown')
        }
def main():
    """Test the irrigation predictor"""
    print("🌱 Irrigation ML Predictor Test")
    print("=" * 40)
    predictor = IrrigationPredictor()
    test_cases = [
        (300, 25),
        (600, 20),
        (800, 30),
        (200, 35),
        (900, 15),
    ]
    print(f"\n🧪 Testing {len(test_cases)} scenarios:")
    print("-" * 60)
    for i, (moisture, temp) in enumerate(test_cases, 1):
        result = predictor.predict_irrigation(moisture, temp)
        print(f"Test {i}:")
        print(f"  Input: Moisture={moisture}, Temperature={temp}°C")
        print(f"  Recommendation: {result['recommendation']}")
        print(f"  Confidence: {result['confidence']}%")
        print(f"  Risk Level: {result['risk_level']}")
        print(f"  Probabilities: OFF={result['probabilities']['pump_off']}%, ON={result['probabilities']['pump_on']}%")
        print()
    print("📊 Model Information:")
    info = predictor.get_model_info()
    for key, value in info.items():
        print(f"  {key}: {value}")
if __name__ == "__main__":
    main()

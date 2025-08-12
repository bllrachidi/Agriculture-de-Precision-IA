import os
import sys
current_dir = os.path.dirname(os.path.abspath(__file__))
parent_dir = os.path.dirname(current_dir)
sys.path.append(parent_dir)

from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from datetime import datetime
import logging
import random
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score
import joblib
import requests

try:
    from shared.database import DatabaseManager
    from shared.response_utils import create_success_response, create_error_response
    from shared.config import config
except ImportError as e:
    print(f"Warning: Could not import shared modules: {e}")
    print("Running in standalone mode...")
    
    def create_success_response(data, message="Success"):
        return {"success": True, "data": data, "message": message}
    
    def create_error_response(message, status_code=500):
        return {"success": False, "error": message, "status_code": status_code}

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

try:
    from shared.config import Config
    app.config['JWT_SECRET_KEY'] = Config.JWT_SECRET_KEY
    jwt = JWTManager(app)
    logger.info("✅ JWT configured with shared config")
except ImportError:
    import os
    from dotenv import load_dotenv
    load_dotenv()
    app.config['JWT_SECRET_KEY'] = os.getenv('JWT_SECRET_KEY', 'dev-secret-key')
    jwt = JWTManager(app)
    logger.info("⚠️ JWT configured in standalone mode")

class CropRecommendationService:
    def __init__(self):
        self.model = None
        self.scaler = None
        self.feature_names = ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall']
        self.crop_labels = []
        self.model_path = 'models/crop_recommendation_model.joblib'
        self.scaler_path = 'models/crop_scaler.joblib'
        self.initialize_model()
    
    def initialize_model(self):
        """Initialize or load the crop recommendation model"""
        try:
            if os.path.exists(self.model_path) and os.path.exists(self.scaler_path):
                self.model = joblib.load(self.model_path)
                self.scaler = joblib.load(self.scaler_path)
                if hasattr(self.model, 'classes_'):
                    self.crop_labels = list(self.model.classes_)
                logger.info("✅ Crop recommendation model loaded from disk")
            else:
                logger.info("🔄 Training new crop recommendation model...")
                self.train_model()
        except Exception as e:
            logger.error(f"❌ Error initializing model: {e}")
            self.train_model()
    
    def train_model(self):
        """Train the crop recommendation model"""
        try:
            csv_path = os.path.join(os.path.dirname(os.path.dirname(current_dir)), 'Crop_recommendation.csv')
            
            if not os.path.exists(csv_path):
                logger.error(f"❌ Dataset not found at: {csv_path}")
                return False
            
            df = pd.read_csv(csv_path)
            logger.info(f"📊 Dataset loaded: {df.shape[0]} samples, {df.shape[1]} features")
            
            X = df[self.feature_names]
            y = df['label']
            self.crop_labels = list(y.unique())
            
            X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
            
            self.scaler = StandardScaler()
            X_train_scaled = self.scaler.fit_transform(X_train)
            X_test_scaled = self.scaler.transform(X_test)
            
            self.model = RandomForestClassifier(n_estimators=100, random_state=42)
            self.model.fit(X_train_scaled, y_train)
            
            y_pred = self.model.predict(X_test_scaled)
            accuracy = accuracy_score(y_test, y_pred)
            
            os.makedirs('models', exist_ok=True)
            joblib.dump(self.model, self.model_path)
            joblib.dump(self.scaler, self.scaler_path)
            
            logger.info(f"✅ Model trained successfully! Accuracy: {accuracy:.4f}")
            logger.info(f"🌾 Available crops: {', '.join(self.crop_labels)}")
            
            return True
            
        except Exception as e:
            logger.error(f"❌ Error training model: {e}")
            return False
    
    def get_weather_features(self, lat=None, lon=None, city_id=None):
        """Get weather features from weather service or generate random values"""
        try:
            if city_id:
                weather_url = f"http://localhost:5001/weather/city/{city_id}"
            elif lat and lon:
                weather_url = f"http://localhost:5001/weather/coordinates?lat={lat}&lon={lon}"
            else:
                return self.generate_random_features()
            
            response = requests.get(weather_url, timeout=5)
            if response.status_code == 200:
                weather_data = response.json()
                if weather_data.get('success') and 'data' in weather_data:
                    data = weather_data['data']
                    return {
                        'temperature': data.get('temperature', random.uniform(15, 35)),
                        'humidity': data.get('humidity', random.uniform(40, 90)),
                        'ph': data.get('ph_level', random.uniform(5.5, 8.5)),
                        'rainfall': random.uniform(50, 300)  # Always random as not in weather API
                    }
            
            return self.generate_random_features()
            
        except Exception as e:
            logger.warning(f"Could not fetch weather data: {e}")
            return self.generate_random_features()
    
    def generate_random_features(self):
        """Generate random environmental features"""
        return {
            'temperature': round(random.uniform(15, 35), 2),
            'humidity': round(random.uniform(40, 90), 2),
            'ph': round(random.uniform(5.5, 8.5), 2),
            'rainfall': round(random.uniform(50, 300), 2)
        }

    def get_user_favorite_city(self, user_token):
        """Get user's favorite city ID from user service using JWT token"""
        try:
            user_url = f"http://localhost:5002/auth/profile"
            headers = {'Authorization': f'Bearer {user_token}'}
            response = requests.get(user_url, headers=headers, timeout=5)

            if response.status_code == 200:
                user_data = response.json()
                if user_data.get('success') and 'data' in user_data:
                    return user_data['data'].get('favorite_city_id')

            logger.warning(f"Failed to get user profile: {response.status_code}")
            return None

        except Exception as e:
            logger.warning(f"Could not fetch user's favorite city: {e}")
            return None
    
    def predict_crop(self, features):
        """Predict the best crop based on features"""
        try:
            if not self.model or not self.scaler:
                return None, "Model not initialized"
            
            feature_array = np.array([[
                features['N'],
                features['P'], 
                features['K'],
                features['temperature'],
                features['humidity'],
                features['ph'],
                features['rainfall']
            ]])
            
            feature_scaled = self.scaler.transform(feature_array)
            prediction = self.model.predict(feature_scaled)[0]
            probabilities = self.model.predict_proba(feature_scaled)[0]
            
            confidence = max(probabilities) * 100
            
            crop_probabilities = {}
            for i, crop in enumerate(self.model.classes_):
                crop_probabilities[crop] = round(probabilities[i] * 100, 2)
            
            return {
                'recommended_crop': prediction,
                'confidence': round(confidence, 2),
                'all_probabilities': crop_probabilities,
                'features_used': features
            }, None
            
        except Exception as e:
            logger.error(f"Error in prediction: {e}")
            return None, str(e)

crop_service = CropRecommendationService()

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return create_success_response({
        'status': 'healthy',
        'service': 'crop-recommendation-service',
        'model_loaded': crop_service.model is not None,
        'available_crops': len(crop_service.crop_labels) if crop_service.crop_labels else 0
    })

@app.route('/crops/available', methods=['GET'])
def get_available_crops():
    """Get list of available crops"""
    return create_success_response({
        'crops': crop_service.crop_labels,
        'total_crops': len(crop_service.crop_labels)
    })

@app.route('/crops/recommend', methods=['POST'])
def recommend_crop():
    """Recommend crop based on soil and environmental conditions"""
    try:
        data = request.get_json()
        
        if 'manual' in data and data['manual']:
            required_fields = ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall']
            missing_fields = [field for field in required_fields if field not in data]
            
            if missing_fields:
                return create_error_response(f"Missing required fields: {', '.join(missing_fields)}", 400)
            
            features = {field: float(data[field]) for field in required_fields}
        
        else:
            if not all(key in data for key in ['N', 'P', 'K']):
                return create_error_response("N, P, K values are required", 400)

            city_id = data.get('city_id')
            if not city_id:
                auth_header = request.headers.get('Authorization')
                if auth_header and auth_header.startswith('Bearer '):
                    token = auth_header.split(' ')[1]
                    city_id = crop_service.get_user_favorite_city(token)

            weather_features = crop_service.get_weather_features(
                lat=data.get('lat'),
                lon=data.get('lon'),
                city_id=city_id
            )
            
            features = {
                'N': float(data['N']),
                'P': float(data['P']),
                'K': float(data['K']),
                **weather_features
            }
        
        result, error = crop_service.predict_crop(features)
        
        if error:
            return create_error_response(error, 500)
        
        return create_success_response(result, "Crop recommendation generated successfully")
        
    except Exception as e:
        logger.error(f"Error in crop recommendation: {e}")
        return create_error_response(str(e), 500)

@app.route('/crops/batch-recommend', methods=['POST'])
def batch_recommend():
    """Batch crop recommendations"""
    try:
        data = request.get_json()
        predictions = data.get('predictions', [])
        
        if not predictions:
            return create_error_response("No predictions data provided", 400)
        
        results = []
        for pred_data in predictions:
            result, error = crop_service.predict_crop(pred_data)
            if result:
                results.append(result)
            else:
                results.append({'error': error})
        
        return create_success_response({
            'predictions': results,
            'total_predictions': len(results)
        })
        
    except Exception as e:
        logger.error(f"Error in batch recommendation: {e}")
        return create_error_response(str(e), 500)

if __name__ == '__main__':
    logger.info("🌾 Starting Crop Recommendation Microservice...")
    
    if not crop_service.model:
        logger.error("❌ Failed to start service - model not loaded")
        sys.exit(1)
    
    logger.info("🚀 Crop Recommendation Service starting on http://localhost:5007")
    logger.info("\nAvailable endpoints:")
    logger.info("  GET  /health                    - Health check")
    logger.info("  GET  /crops/available           - Get available crops")
    logger.info("  POST /crops/recommend           - Single crop recommendation")
    logger.info("  POST /crops/batch-recommend     - Batch recommendations")
    
    app.run(host='0.0.0.0', port=5007, debug=True)

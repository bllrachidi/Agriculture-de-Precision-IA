import os
import sys
current_dir = os.path.dirname(os.path.abspath(__file__))
parent_dir = os.path.dirname(current_dir)
sys.path.append(parent_dir)

from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
import logging
import numpy as np
import tensorflow as tf
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing import image
from PIL import Image
import io
import base64
from datetime import datetime
import requests
import json

try:
    from shared.response_utils import create_success_response, create_error_response
    from shared.config import Config
except ImportError as e:
    print(f"Warning: Could not import shared modules: {e}")
    def create_success_response(data, message="Success"):
        return {"success": True, "data": data, "message": message}
    def create_error_response(message, status_code=400):
        return {"success": False, "error": message, "status_code": status_code}

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

try:
    config = Config()
    app.config['JWT_SECRET_KEY'] = config.JWT_SECRET_KEY
    jwt = JWTManager(app)
    logger.info("✅ JWT configured with shared config")
except:
    import os
    from dotenv import load_dotenv
    load_dotenv()
    app.config['JWT_SECRET_KEY'] = os.getenv('JWT_SECRET_KEY', 'dev-secret-key')
    jwt = JWTManager(app)
    logger.info("⚠️ JWT configured in standalone mode")

class PlantAnalyzerService:
    def __init__(self):
        self.model = None
        self.class_names = []
        self.model_path = 'model/plant_disease_model.h5'
        self.dataset_path = 'dataset/PlantVillage'
        from dotenv import load_dotenv
        load_dotenv('../../.env')
        self.groq_api_key = os.getenv('GROQ_API_KEY', 'gsk_your_groq_api_key_here')
        self.groq_api_url = 'https://api.groq.com/openai/v1/chat/completions'
        self.initialize_model()
    
    def initialize_model(self):
        """Initialize the plant disease classification model"""
        try:
            if os.path.exists(self.model_path):
                self.model = load_model(self.model_path)
                logger.info("✅ Plant disease model loaded successfully")
                
                self.class_names = self.get_class_names()
                logger.info(f"📋 Loaded {len(self.class_names)} plant disease classes")
            else:
                logger.warning(f"⚠️ Model not found at {self.model_path}")
                logger.info("💡 Train a model using: python train_improved_model.py")
                self.class_names = self.get_default_classes()
        except Exception as e:
            logger.error(f"❌ Error loading model: {e}")
            self.model = None
            self.class_names = self.get_default_classes()
    
    def get_class_names(self):
        """Get class names from dataset directory"""
        try:
            if os.path.exists(self.dataset_path):
                class_names = []
                for class_dir in sorted(os.listdir(self.dataset_path)):
                    if os.path.isdir(os.path.join(self.dataset_path, class_dir)):
                        class_names.append(class_dir)
                return class_names
            else:
                return self.get_default_classes()
        except Exception as e:
            logger.error(f"Error reading class names: {e}")
            return self.get_default_classes()
    
    def get_default_classes(self):
        """Default class names if dataset directory is not available"""
        return [
            'Apple___Apple_scab', 'Apple___Black_rot', 'Apple___Cedar_apple_rust', 'Apple___healthy',
            'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot', 'Corn_(maize)___Common_rust_',
            'Corn_(maize)___Northern_Leaf_Blight', 'Corn_(maize)___healthy',
            'Grape___Black_rot', 'Grape___Esca_(Black_Measles)', 'Grape___Leaf_blight_(Isariopsis_Leaf_Spot)', 'Grape___healthy',
            'Orange___Haunglongbing_(Citrus_greening)', 'Peach___Bacterial_spot', 'Peach___healthy',
            'Pepper__bell___Bacterial_spot', 'Pepper__bell___healthy',
            'Potato___Early_blight', 'Potato___Late_blight', 'Potato___healthy',
            'Strawberry___Leaf_scorch', 'Strawberry___healthy',
            'Tomato___Bacterial_spot', 'Tomato___Early_blight', 'Tomato___Late_blight',
            'Tomato___Leaf_Mold', 'Tomato___Septoria_leaf_spot', 'Tomato___Spider_mites Two-spotted_spider_mite',
            'Tomato___Target_Spot', 'Tomato___Tomato_Yellow_Leaf_Curl_Virus', 'Tomato___Tomato_mosaic_virus', 'Tomato___healthy'
        ]
    
    def generate_groq_recommendation(self, predicted_class, confidence):
        """Generate recommendation using Groq AI for all plant diseases"""
        try:
            if '___' in predicted_class:
                plant_type, condition = predicted_class.split('___', 1)
            elif '_' in predicted_class:
                parts = predicted_class.split('_')
                plant_type = parts[0]
                condition = '_'.join(parts[1:]) if len(parts) > 1 else 'unknown'
            else:
                plant_type = predicted_class
                condition = 'unknown'
            
            plant_type = plant_type.replace('_', ' ').replace('(', '').replace(')', '')
            condition = condition.replace('_', ' ')
            
            prompt = f"""
Vous êtes un expert agricole spécialisé dans les maladies des plantes. 
Analysez cette maladie de plante et fournissez des recommandations de traitement en français.

Plante: {plant_type}
Maladie/Condition: {condition}
Confiance de détection: {confidence:.1f}%

Fournissez une réponse JSON avec exactement cette structure:
{{
    "treatment": "Description détaillée du traitement recommandé en français",
    "severity": "severe|moderate|mild|none",
    "prevention": "Conseils de prévention en français"
}}

Règles importantes:
- Réponse uniquement en français
- Soyez spécifique sur les fongicides/traitements à utiliser
- Indiquez la gravité selon les mots-clés: "immédiatement", "retirez" = severe; "fongicide", "traitement" = moderate; "surveillance" = mild/none
- Donnez des conseils pratiques et professionnels
"""

            headers = {
                'Authorization': f'Bearer {self.groq_api_key}',
                'Content-Type': 'application/json'
            }
            
            data = {
                'model': 'llama-3.1-8b-instant',
                'messages': [
                    {
                        'role': 'user',
                        'content': prompt
                    }
                ],
                'temperature': 0.3,
                'max_tokens': 500
            }
            
            logger.info(f"🤖 Generating Groq AI recommendation for {predicted_class}")
            
            response = requests.post(self.groq_api_url, headers=headers, json=data, timeout=30)
            
            if response.status_code == 200:
                result = response.json()
                ai_response = result['choices'][0]['message']['content']
                
                try:
                    if '{' in ai_response and '}' in ai_response:
                        start = ai_response.find('{')
                        end = ai_response.rfind('}') + 1
                        json_str = ai_response[start:end]
                        recommendation = json.loads(json_str)
                        
                        recommendation['source'] = 'Groq AI'
                        
                        logger.info(f"✅ Generated Groq AI recommendation successfully")
                        return recommendation
                    else:
                        raise ValueError("No JSON found in response")
                        
                except (json.JSONDecodeError, ValueError) as e:
                    logger.warning(f"⚠️ Failed to parse Groq AI JSON response: {e}")
                    return {
                        "treatment": ai_response[:200] + "..." if len(ai_response) > 200 else ai_response,
                        "severity": "moderate",
                        "prevention": "Suivez les bonnes pratiques agricoles et consultez un expert si nécessaire.",
                        "source": "Groq AI (text)"
                    }
            else:
                logger.error(f"❌ Groq API error: {response.status_code} - {response.text}")
                
        except Exception as e:
            logger.error(f"❌ Error generating Groq recommendation: {e}")
            
        return {
            "treatment": f"Consultez un expert agricole pour le traitement de {condition} sur {plant_type}.",
            "severity": "unknown",
            "prevention": "Surveillez régulièrement vos plantes et maintenez de bonnes pratiques culturales.",
            "source": "Fallback"
        }

plant_service = PlantAnalyzerService()

def predict_disease(image_data):
    """Predict plant disease from image data"""
    try:
        if not plant_service.model:
            return None, "Model not loaded"

        # Process image
        img = Image.open(io.BytesIO(image_data))
        img = img.convert('RGB')
        img = img.resize((128, 128))

        # Convert to array and normalize
        img_array = np.array(img) / 255.0
        img_array = np.expand_dims(img_array, axis=0)

        # Make prediction
        predictions = plant_service.model.predict(img_array)
        predicted_index = np.argmax(predictions[0])
        predicted_class = plant_service.class_names[predicted_index]
        confidence = float(np.max(predictions[0]))

        logger.info(f"Predicted class: {predicted_class} with confidence: {confidence:.2f}")

        # Get AI recommendation for ALL predictions
        recommendation = plant_service.generate_groq_recommendation(predicted_class, confidence * 100)

        # Get top 3 predictions
        top_indices = np.argsort(predictions[0])[-3:][::-1]
        top_predictions = []
        for idx in top_indices:
            top_predictions.append({
                "class": plant_service.class_names[idx],
                "confidence": float(predictions[0][idx]) * 100,
                "plant": plant_service.class_names[idx].split('___')[0],
                "condition": plant_service.class_names[idx].split('___')[1] if '___' in plant_service.class_names[idx] else 'unknown'
            })

        return {
            "predicted_class": predicted_class,
            "confidence": confidence * 100,
            "plant_type": predicted_class.split('___')[0] if '___' in predicted_class else predicted_class,
            "condition": predicted_class.split('___')[1] if '___' in predicted_class else 'unknown',
            "recommendation": recommendation,
            "top_predictions": top_predictions,
            "analysis_timestamp": datetime.now().isoformat()
        }, None

    except Exception as e:
        logger.error(f"Error in prediction: {e}")
        return None, str(e)

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return create_success_response({
        "status": "healthy",
        "service": "plant-analyzer-service",
        "model_loaded": plant_service.model is not None,
        "available_classes": len(plant_service.class_names),
        "ai_powered": True,
        "groq_configured": bool(plant_service.groq_api_key and plant_service.groq_api_key != 'gsk_your_groq_api_key_here')
    })

@app.route('/plants/analyze', methods=['POST'])
def analyze_plant():
    """Analyze plant disease from uploaded image"""
    try:
        if 'image' not in request.files:
            return create_error_response("No image file provided", 400)

        file = request.files['image']
        if file.filename == '':
            return create_error_response("No image file selected", 400)

        # Read image data
        image_data = file.read()

        # Predict disease
        result, error = predict_disease(image_data)

        if error:
            return create_error_response(f"Prediction failed: {error}", 500)

        return create_success_response(result, "Plant analysis completed successfully")

    except Exception as e:
        logger.error(f"Error in analyze_plant: {e}")
        return create_error_response(f"Analysis failed: {str(e)}", 500)

@app.route('/plants/analyze-base64', methods=['POST'])
def analyze_plant_base64():
    """Analyze plant disease from base64 encoded image"""
    try:
        data = request.get_json()

        if not data or 'image' not in data:
            return create_error_response("No image data provided", 400)

        # Decode base64 image
        try:
            image_data = base64.b64decode(data['image'])
        except Exception as e:
            return create_error_response(f"Invalid base64 image data: {str(e)}", 400)

        # Predict disease
        result, error = predict_disease(image_data)

        if error:
            return create_error_response(f"Prediction failed: {error}", 500)

        return create_success_response(result, "Plant analysis completed successfully")

    except Exception as e:
        logger.error(f"Error in analyze_plant_base64: {e}")
        return create_error_response(f"Analysis failed: {str(e)}", 500)

@app.route('/plants/classes', methods=['GET'])
def get_plant_classes():
    """Get all available plant disease classes"""
    try:
        classes_info = []
        for class_name in plant_service.class_names:
            if '___' in class_name:
                plant_type, condition = class_name.split('___', 1)
            else:
                plant_type = class_name
                condition = 'unknown'

            classes_info.append({
                "class_name": class_name,
                "plant_type": plant_type,
                "condition": condition,
                "is_healthy": 'healthy' in condition.lower()
            })

        return create_success_response({
            "classes": classes_info,
            "total_classes": len(classes_info),
            "ai_powered": True
        })

    except Exception as e:
        logger.error(f"Error getting classes: {e}")
        return create_error_response(f"Failed to get classes: {str(e)}", 500)

if __name__ == '__main__':
    logger.info("🌱 Starting Plant Analyzer Service with Groq AI...")
    logger.info("🤖 All recommendations powered by AI - No CSV database needed!")
    app.run(host='0.0.0.0', port=5008, debug=True)

"""
Irrigation Microservice
Smart irrigation recommendations using ML model
"""
import os
import sys
current_dir = os.path.dirname(os.path.abspath(__file__))
parent_dir = os.path.dirname(current_dir)
sys.path.append(parent_dir)
from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime
import logging
try:
    from shared.database import DatabaseManager
    from shared.response_utils import create_success_response, create_error_response
    from shared.config import config
except ImportError as e:
    print(f"Warning: Could not import shared modules: {e}")
    print("Running in standalone mode...")
    import mysql.connector
    class DatabaseManager:
        def __init__(self):
            try:
                self.connection = mysql.connector.connect(
                    host='localhost',
                    user='root',
                    password='',
                    database='wheather_ai'
                )
            except Exception as e:
                print(f"Database connection failed: {e}")
                self.connection = None
        def execute_single(self, query, params):
            if not self.connection:
                return None
            try:
                cursor = self.connection.cursor(dictionary=True)
                cursor.execute(query, params)
                result = cursor.fetchone()
                cursor.close()
                return result
            except Exception as e:
                print(f"Database query failed: {e}")
                return None
    def create_success_response(data, message):
        return jsonify({'success': True, 'data': data, 'message': message})
    def create_error_response(message, status_code):
        return jsonify({'error': message}), status_code
    class Config:
        FRONTEND_URLS = ['http://localhost:3000']
    config = Config()
sys.path.append(current_dir)
from irrigation_predictor import IrrigationPredictor
app = Flask(__name__)
CORS(app,
     origins=['http://localhost:8080', 'http://localhost:3000', 'http://127.0.0.1:8080'],
     supports_credentials=True,
     allow_headers=['Content-Type', 'Authorization'],
     methods=['GET', 'POST', 'OPTIONS'])
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
try:
    db = DatabaseManager()
except:
    db = DatabaseManager()
predictor = None
def initialize_predictor():
    """Initialize the ML predictor"""
    global predictor
    try:
        predictor = IrrigationPredictor()
        print("✅ Irrigation predictor initialized successfully")
        return True
    except Exception as e:
        print(f"❌ Failed to initialize predictor: {e}")
        return False
@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'service': 'Irrigation ML API',
        'timestamp': datetime.now().isoformat(),
        'model_loaded': predictor is not None
    })
@app.route('/model/info', methods=['GET'])
def get_model_info():
    """Get information about the loaded model"""
    if predictor is None:
        return jsonify({'error': 'Model not loaded'}), 500
    try:
        info = predictor.get_model_info()
        return jsonify({
            'success': True,
            'model_info': info,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500
@app.route('/predict', methods=['POST'])
def predict_irrigation():
    """
    Predict irrigation recommendation
    Expected JSON payload:
    {
        "moisture": 500,
        "temperature": 25
    }
    """
    if predictor is None:
        return jsonify({'error': 'Model not loaded'}), 500
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'No JSON data provided'}), 400
        if 'moisture' not in data or 'temperature' not in data:
            return jsonify({
                'error': 'Missing required fields: moisture, temperature'
            }), 400
        moisture = float(data['moisture'])
        temperature = float(data['temperature'])
        if moisture < 0 or moisture > 1000:
            return jsonify({
                'error': 'Moisture must be between 0 and 1000'
            }), 400
        if temperature < -10 or temperature > 50:
            return jsonify({
                'error': 'Temperature must be between -10°C and 50°C'
            }), 400
        result = predictor.predict_irrigation(moisture, temperature)
        return jsonify({
            'success': True,
            'prediction': result,
            'timestamp': datetime.now().isoformat()
        })
    except ValueError as e:
        return jsonify({'error': f'Invalid data format: {e}'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500
@app.route('/predict/batch', methods=['POST'])
def predict_irrigation_batch():
    """
    Predict irrigation for multiple data points
    Expected JSON payload:
    {
        "data": [
            {"moisture": 500, "temperature": 25},
            {"moisture": 300, "temperature": 30},
            {"moisture": 700, "temperature": 20}
        ]
    }
    """
    if predictor is None:
        return jsonify({'error': 'Model not loaded'}), 500
    try:
        request_data = request.get_json()
        if not request_data or 'data' not in request_data:
            return jsonify({'error': 'No data array provided'}), 400
        data_points = request_data['data']
        if not isinstance(data_points, list):
            return jsonify({'error': 'Data must be an array'}), 400
        batch_data = []
        for i, point in enumerate(data_points):
            if 'moisture' not in point or 'temperature' not in point:
                return jsonify({
                    'error': f'Missing fields in data point {i}: moisture, temperature'
                }), 400
            moisture = float(point['moisture'])
            temperature = float(point['temperature'])
            batch_data.append((moisture, temperature))
        results = predictor.predict_batch(batch_data)
        return jsonify({
            'success': True,
            'predictions': results,
            'count': len(results),
            'timestamp': datetime.now().isoformat()
        })
    except ValueError as e:
        return jsonify({'error': f'Invalid data format: {e}'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500
@app.route('/predict/weather', methods=['POST'])
def predict_from_weather():
    """
    Predict irrigation based on weather data
    Expected JSON payload:
    {
        "moisture": 500,      // from weather API
        "temperature": 25,    // from weather API
        "humidity": 65,       // optional
        "city": "Casablanca"  // optional
    }
    """
    if predictor is None:
        return jsonify({'error': 'Model not loaded'}), 500
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'No JSON data provided'}), 400
        moisture = float(data.get('moisture', 0))
        temperature = float(data.get('temperature', 0))
        humidity = data.get('humidity')
        city = data.get('city', 'Unknown')
        result = predictor.predict_irrigation(moisture, temperature)
        result['weather_context'] = {
            'city': city,
            'humidity': humidity,
            'source': 'weather_api'
        }
        return jsonify({
            'success': True,
            'prediction': result,
            'timestamp': datetime.now().isoformat()
        })
    except ValueError as e:
        return jsonify({'error': f'Invalid data format: {e}'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500
@app.route('/irrigation/alerts/<int:city_id>', methods=['GET'])
def get_irrigation_alerts(city_id):
    """
    Get irrigation alerts for a specific city
    Returns irrigation recommendations with alert levels
    """
    if predictor is None:
        return create_error_response('Model not loaded', 500)
    try:
        weather_data = None
        city_name = "Unknown City"
        try:
            weather_query = """
            SELECT wd.*, c.name as city_name, c.lat, c.lon
            FROM weather_data wd
            JOIN cities c ON wd.city_id = c.id
            WHERE wd.city_id = %s
            ORDER BY wd.fetched_at DESC
            LIMIT 1
            """
            weather_data = db.execute_single(weather_query, (city_id,))
            if weather_data:
                city_name = weather_data.get('city_name', 'Unknown City')
        except Exception as e:
            logger.warning(f"Database query failed: {e}")
        if weather_data:
            moisture = weather_data.get('moisture', 500)
            temperature = weather_data.get('temperature', 25)
            humidity = weather_data.get('humidity', 60)
            last_updated = weather_data.get('fetched_at', datetime.now().isoformat())
        else:
            import random
            moisture = random.randint(300, 800)
            temperature = random.randint(20, 35)
            humidity = random.randint(40, 80)
            last_updated = datetime.now().isoformat()
            city_name = f"Demo City {city_id}"
        result = predictor.predict_irrigation(moisture, temperature)
        alert_level = determine_alert_level(result, moisture, temperature)
        alert_data = {
            'city_id': city_id,
            'city_name': city_name,
            'current_conditions': {
                'moisture': moisture,
                'temperature': temperature,
                'humidity': humidity,
                'last_updated': last_updated
            },
            'irrigation_recommendation': result,
            'alert': {
                'level': alert_level,
                'message': get_alert_message(alert_level, result),
                'priority': get_alert_priority(alert_level),
                'timestamp': datetime.now().isoformat()
            }
        }
        return create_success_response(alert_data, "Irrigation alert retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting irrigation alerts: {e}")
        return create_error_response(str(e), 500)
def determine_alert_level(prediction_result, moisture, temperature):
    """Determine alert level based on prediction and conditions"""
    confidence = prediction_result.get('confidence', 0)
    prediction = prediction_result.get('prediction', 0)
    risk_level = prediction_result.get('risk_level', 'LOW_RISK')
    if moisture < 200 and temperature > 30 and prediction == 1:
        return 'CRITICAL'
    if prediction == 1 and confidence > 90:
        return 'HIGH'
    if prediction == 1 and confidence > 70:
        return 'MEDIUM'
    if prediction == 0:
        return 'LOW'
    if risk_level == 'HIGH_RISK':
        return 'WARNING'
    return 'LOW'
def get_alert_message(alert_level, prediction_result):
    """Get human-readable alert message"""
    recommendation = prediction_result.get('recommendation', '')
    confidence = prediction_result.get('confidence', 0)
    messages = {
        'CRITICAL': f'🚨 URGENT: {recommendation} - Critical irrigation needed!',
        'HIGH': f'🔴 HIGH PRIORITY: {recommendation} (Confidence: {confidence}%)',
        'MEDIUM': f'🟡 MEDIUM PRIORITY: {recommendation} (Confidence: {confidence}%)',
        'WARNING': f'⚠️ WARNING: Uncertain conditions - Manual review recommended',
        'LOW': f'🟢 LOW PRIORITY: {recommendation} (Confidence: {confidence}%)'
    }
    return messages.get(alert_level, recommendation)
def get_alert_priority(alert_level):
    """Get numeric priority for sorting"""
    priorities = {
        'CRITICAL': 5,
        'HIGH': 4,
        'MEDIUM': 3,
        'WARNING': 2,
        'LOW': 1
    }
    return priorities.get(alert_level, 1)
@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Endpoint not found'}), 404
@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': 'Internal server error'}), 500
if __name__ == '__main__':
    print("🌱 Starting Irrigation Microservice...")
    if not initialize_predictor():
        print("❌ Failed to start service - model not loaded")
        sys.exit(1)
    print("🚀 Irrigation Service starting on http://localhost:5006")
    print("\nAvailable endpoints:")
    print("  GET  /health                    - Health check")
    print("  GET  /model/info                - Model information")
    print("  POST /predict                   - Single prediction")
    print("  POST /predict/batch             - Batch predictions")
    print("  POST /predict/weather           - Weather-based prediction")
    print("  GET  /irrigation/alerts/{city}  - Irrigation alerts")
    app.run(host='0.0.0.0', port=5006, debug=True)

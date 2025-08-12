import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, jwt_required, get_jwt_identity
import logging
import requests
from datetime import datetime, timedelta
from shared.config import config
from shared.database import db
from shared.utils import (
    create_error_response,
    create_success_response,
    get_current_timestamp,
    format_timestamp,
    get_alert_severity_level
)
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
app = Flask(__name__)
app.config['JWT_SECRET_KEY'] = config.JWT_SECRET_KEY
jwt = JWTManager(app)
CORS(app, origins=config.FRONTEND_URLS, supports_credentials=True)
class AlertService:
    def __init__(self):
        self.alert_thresholds = {
            'temperature': {
                'critical': {'min': -30, 'max': 45},
                'high': {'min': -20, 'max': 38},
                'medium': {'min': -10, 'max': 35},
                'low': {'min': 0, 'max': 30}
            },
            'humidity': {
                'critical': {'min': 10, 'max': 95},
                'high': {'min': 20, 'max': 90},
                'medium': {'min': 25, 'max': 85},
                'low': {'min': 30, 'max': 80}
            },
            'wind_speed': {
                'critical': {'min': 0, 'max': 100},
                'high': {'min': 0, 'max': 70},
                'medium': {'min': 0, 'max': 40},
                'low': {'min': 0, 'max': 25}
            },
            'uv_index': {
                'critical': {'min': 0, 'max': 11},
                'high': {'min': 0, 'max': 8},
                'medium': {'min': 0, 'max': 6},
                'low': {'min': 0, 'max': 3}
            }
        }
        self.alert_messages = {
            'temperature': {
                'critical': "🚨 Température extrême! Restez à l'intérieur et prenez des précautions immédiates.",
                'high': "🔥 Température très élevée! Restez hydraté et évitez l'exposition prolongée.",
                'medium': "⚠️ Température élevée. Prenez des précautions et restez hydraté.",
                'low': "🌡️ Température modérément élevée. Restez confortable."
            },
            'humidity': {
                'critical': "🚨 Humidité extrême! Conditions dangereuses.",
                'high': "💧 Humidité très faible/élevée. Risque de déshydratation ou d'inconfort.",
                'medium': "⚠️ Humidité anormale. Surveillez votre confort.",
                'low': "💨 Humidité légèrement anormale."
            },
            'wind_speed': {
                'critical': "🚨 Vents extrêmes! Restez à l'intérieur, conditions très dangereuses.",
                'high': "💨 Vents très forts! Attention aux objets volants et déplacements.",
                'medium': "⚠️ Vents forts. Soyez prudent lors des déplacements.",
                'low': "🌬️ Vents modérés. Attention aux objets légers."
            },
            'uv_index': {
                'critical': "🚨 UV extrême! Évitez toute exposition au soleil.",
                'high': "☀️ UV très élevé! Portez un écran solaire et des lunettes.",
                'medium': "⚠️ UV élevé. Protection solaire recommandée.",
                'low': "🕶️ UV modéré. Protection solaire conseillée."
            }
        }
    def check_weather_alerts(self, weather_data):
        """Check weather data against thresholds and generate alerts"""
        alerts = []
        city_id = weather_data.get('city_id')
        if not city_id:
            logger.warning("No city_id provided in weather data")
            return alerts
        temp = weather_data.get('temperature')
        if temp is not None:
            severity = self._check_threshold('temperature', temp)
            if severity:
                alert = self._create_alert(city_id, 'Température', severity, temp, 'temperature')
                if alert:
                    alerts.append(alert)
        humidity = weather_data.get('humidity')
        if humidity is not None:
            severity = self._check_threshold('humidity', humidity)
            if severity:
                alert = self._create_alert(city_id, 'Humidité', severity, humidity, 'humidity')
                if alert:
                    alerts.append(alert)
        wind_speed = weather_data.get('wind_speed')
        if wind_speed is not None:
            severity = self._check_threshold('wind_speed', wind_speed)
            if severity:
                alert = self._create_alert(city_id, 'Vent', severity, wind_speed, 'wind_speed')
                if alert:
                    alerts.append(alert)
        uv_index = weather_data.get('uv_index')
        if uv_index is not None and uv_index > 0:
            severity = self._check_threshold('uv_index', uv_index)
            if severity:
                alert = self._create_alert(city_id, 'UV', severity, uv_index, 'uv_index')
                if alert:
                    alerts.append(alert)
        return alerts
    def _check_threshold(self, alert_type, value):
        """Check if value exceeds thresholds"""
        thresholds = self.alert_thresholds.get(alert_type, {})
        for severity in ['critical', 'high', 'medium', 'low']:
            threshold = thresholds.get(severity, {})
            min_val = threshold.get('min', float('-inf'))
            max_val = threshold.get('max', float('inf'))
            if value < min_val or value > max_val:
                return severity
        return None
    def _create_alert(self, city_id, alert_type, severity, value, metric_type):
        """Create and store alert in database"""
        try:
            recent_alert_query = """
            SELECT id FROM weather_alerts
            WHERE city_id = %s AND alert_type = %s AND severity = %s
            AND triggered_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)
            """
            existing_alert = db.execute_single(recent_alert_query, (city_id, alert_type, severity))
            if existing_alert:
                logger.info(f"Similar alert already exists for {alert_type} in city {city_id}")
                return None
            message = self.alert_messages.get(metric_type, {}).get(severity, f"Alert: {alert_type} - {value}")
            alert_query = """
            INSERT INTO weather_alerts (city_id, alert_type, severity, message, triggered_at)
            VALUES (%s, %s, %s, %s, %s)
            """
            alert_id = db.execute_insert(alert_query, (
                city_id,
                alert_type,
                severity.title(),
                message,
                format_timestamp(get_current_timestamp())
            ))
            alert_data = {
                'id': alert_id,
                'city_id': city_id,
                'alert_type': alert_type,
                'severity': severity.title(),
                'message': message,
                'value': value,
                'triggered_at': get_current_timestamp().isoformat()
            }
            logger.info(f"Alert created: {alert_type} - {severity} for city {city_id}")
            return alert_data
        except Exception as e:
            logger.error(f"Error creating alert: {e}")
            return None
    def get_city_alerts(self, city_id, limit=10):
        """Get recent alerts for a city"""
        try:
            alerts_query = """
            SELECT * FROM weather_alerts
            WHERE city_id = %s
            ORDER BY triggered_at DESC
            LIMIT %s
            """
            return db.execute_query(alerts_query, (city_id, limit))
        except Exception as e:
            logger.error(f"Error getting city alerts: {e}")
            return []
    def get_active_alerts(self, hours=24):
        """Get all active alerts within specified hours"""
        try:
            active_alerts_query = """
            SELECT wa.*, c.name as city_name, c.country
            FROM weather_alerts wa
            JOIN cities c ON wa.city_id = c.id
            WHERE wa.triggered_at > DATE_SUB(NOW(), INTERVAL %s HOUR)
            ORDER BY wa.triggered_at DESC
            """
            return db.execute_query(active_alerts_query, (hours,))
        except Exception as e:
            logger.error(f"Error getting active alerts: {e}")
            return []
alert_service = AlertService()
@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return create_success_response({'status': 'healthy', 'service': 'alert-service'})
@app.route('/alerts/check', methods=['POST'])
def check_alerts():
    """Check weather data for alerts"""
    try:
        data = request.get_json()
        weather_data = data.get('weather_data', {})
        if not weather_data:
            return create_error_response("Weather data is required", 400)
        alerts = alert_service.check_weather_alerts(weather_data)
        return create_success_response({
            'alerts_generated': len(alerts),
            'alerts': alerts
        }, f"Generated {len(alerts)} alerts")
    except Exception as e:
        logger.error(f"Error checking alerts: {e}")
        return create_error_response(str(e), 500)
@app.route('/alerts/city/<int:city_id>', methods=['GET'])
def get_city_alerts(city_id):
    """Get alerts for a specific city"""
    try:
        limit = request.args.get('limit', 10, type=int)
        alerts = alert_service.get_city_alerts(city_id, limit)
        return create_success_response(alerts, "City alerts retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting city alerts: {e}")
        return create_error_response(str(e), 500)
@app.route('/alerts/active', methods=['GET'])
def get_active_alerts():
    """Get all active alerts"""
    try:
        hours = request.args.get('hours', 24, type=int)
        alerts = alert_service.get_active_alerts(hours)
        return create_success_response(alerts, "Active alerts retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting active alerts: {e}")
        return create_error_response(str(e), 500)
@app.route('/alerts/summary', methods=['GET'])
def get_alerts_summary():
    """Get alerts summary statistics"""
    try:
        summary_query = """
        SELECT
            severity,
            COUNT(*) as count,
            MAX(triggered_at) as latest_alert
        FROM weather_alerts
        WHERE triggered_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)
        GROUP BY severity
        ORDER BY
            CASE severity
                WHEN 'Critique' THEN 1
                WHEN 'Élevé' THEN 2
                WHEN 'Moyen' THEN 3
                WHEN 'Bas' THEN 4
            END
        """
        summary = db.execute_query(summary_query)
        total_query = """
        SELECT COUNT(*) as total_alerts
        FROM weather_alerts
        WHERE triggered_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)
        """
        total_result = db.execute_single(total_query)
        total_alerts = total_result['total_alerts'] if total_result else 0
        return create_success_response({
            'total_alerts_24h': total_alerts,
            'by_severity': summary
        }, "Alerts summary retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting alerts summary: {e}")
        return create_error_response(str(e), 500)
@app.route('/weather/city/<int:city_id>', methods=['GET'])
def get_weather_with_alerts(city_id):
    """Get weather data with user-specific alert thresholds applied"""
    try:
        logger.info(f"Fetching weather data for city {city_id} from weather service")
        try:
            weather_response = requests.get(f'http://localhost:5001/weather/city/{city_id}', timeout=10)
            logger.info(f"Weather service response status: {weather_response.status_code}")
            if weather_response.status_code == 200:
                weather_data = weather_response.json()
                logger.info(f"Successfully parsed weather data for city {city_id}")
            else:
                logger.error(f"Weather service returned error: {weather_response.status_code}")
                return create_error_response("Weather service error", weather_response.status_code)
        except requests.exceptions.RequestException as e:
            logger.error(f"Failed to connect to weather service: {e}")
            return create_error_response(f"Weather service unavailable: {str(e)}", 503)
        user_thresholds = None
        try:
            from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
            verify_jwt_in_request(optional=True)
            user_id = get_jwt_identity()
            if user_id:
                user_response = requests.get(
                    f'http://localhost:5002/users/alert-thresholds',
                    headers={'Authorization': request.headers.get('Authorization')}
                )
                if user_response.status_code == 200:
                    user_thresholds = user_response.json().get('data')
                    logger.info(f"Loaded user thresholds for user {user_id}")
        except Exception as e:
            logger.warning(f"Could not load user thresholds: {e}")
        if 'data' in weather_data and 'error' in weather_data:
            weather_data = {
                'success': not weather_data['error'],
                'data': weather_data['data']
            }
        if 'data' in weather_data:
            weather_data['data']['user_thresholds'] = user_thresholds
        return weather_data
    except Exception as e:
        logger.error(f"Error getting weather with alerts: {e}")
        return create_error_response(str(e), 500)
@app.route('/weather/coordinates', methods=['GET'])
def get_weather_by_coordinates_with_alerts():
    """Get weather data by coordinates with user-specific alert thresholds"""
    try:
        lat = request.args.get('lat')
        lon = request.args.get('lon')
        if not lat or not lon:
            return create_error_response("Latitude and longitude are required", 400)
        weather_response = requests.get(f'http://localhost:5001/weather/coordinates?lat={lat}&lon={lon}')
        if weather_response.status_code != 200:
            return create_error_response("Failed to fetch weather data", weather_response.status_code)
        weather_data = weather_response.json()
        user_thresholds = None
        try:
            from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
            verify_jwt_in_request(optional=True)
            user_id = get_jwt_identity()
            if user_id:
                user_response = requests.get(
                    f'http://localhost:5002/users/alert-thresholds',
                    headers={'Authorization': request.headers.get('Authorization')}
                )
                if user_response.status_code == 200:
                    user_thresholds = user_response.json().get('data')
        except Exception as e:
            logger.warning(f"Could not load user thresholds: {e}")
        if 'data' in weather_data:
            weather_data['data']['user_thresholds'] = user_thresholds
        return weather_data
    except Exception as e:
        logger.error(f"Error getting weather by coordinates with alerts: {e}")
        return create_error_response(str(e), 500)
if __name__ == '__main__':
    if not db.test_connection():
        logger.error("Failed to connect to database. Exiting...")
        exit(1)
    logger.info(f"Starting Alert Service on port {config.ALERT_SERVICE_PORT}")
    app.run(host='0.0.0.0', port=config.ALERT_SERVICE_PORT, debug=config.FLASK_DEBUG)

import requests
import logging
from datetime import datetime, timezone
from functools import wraps
from flask import jsonify, request
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
import bcrypt
logger = logging.getLogger(__name__)
def hash_password(password):
    """Hash a password using bcrypt"""
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
def verify_password(password, hashed):
    """Verify a password against its hash"""
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))
def get_current_timestamp():
    """Get current timestamp in UTC"""
    return datetime.now(timezone.utc)
def format_timestamp(timestamp):
    """Format timestamp for database storage"""
    if isinstance(timestamp, datetime):
        return timestamp.strftime('%Y-%m-%d %H:%M:%S')
    return timestamp
def make_service_request(url, method='GET', data=None, headers=None):
    """Make HTTP request to another microservice"""
    try:
        if headers is None:
            headers = {'Content-Type': 'application/json'}
        if method.upper() == 'GET':
            response = requests.get(url, headers=headers, timeout=10)
        elif method.upper() == 'POST':
            response = requests.post(url, json=data, headers=headers, timeout=10)
        elif method.upper() == 'PUT':
            response = requests.put(url, json=data, headers=headers, timeout=10)
        elif method.upper() == 'DELETE':
            response = requests.delete(url, headers=headers, timeout=10)
        else:
            raise ValueError(f"Unsupported HTTP method: {method}")
        response.raise_for_status()
        return response.json() if response.content else {}
    except requests.exceptions.RequestException as e:
        logger.error(f"Service request failed: {url} - {e}")
        raise Exception(f"Service communication error: {str(e)}")
def jwt_required_optional(f):
    """JWT decorator that allows optional authentication"""
    @wraps(f)
    def decorated(*args, **kwargs):
        try:
            verify_jwt_in_request(optional=True)
            return f(*args, **kwargs)
        except Exception as e:
            logger.warning(f"JWT verification failed: {e}")
            return f(*args, **kwargs)
    return decorated
def validate_required_fields(data, required_fields):
    """Validate that all required fields are present in data"""
    missing_fields = [field for field in required_fields if field not in data or data[field] is None]
    if missing_fields:
        return False, f"Missing required fields: {', '.join(missing_fields)}"
    return True, None
def create_error_response(message, status_code=400):
    """Create standardized error response"""
    return jsonify({
        'error': True,
        'message': message,
        'timestamp': get_current_timestamp().isoformat()
    }), status_code
def create_success_response(data=None, message="Success"):
    """Create standardized success response"""
    response = {
        'error': False,
        'message': message,
        'timestamp': get_current_timestamp().isoformat()
    }
    if data is not None:
        response['data'] = data
    return jsonify(response)
def log_service_call(service_name, endpoint, method='GET'):
    """Log service calls for debugging"""
    logger.info(f"Service call: {service_name} - {method} {endpoint}")
def convert_celsius_to_fahrenheit(celsius):
    """Convert temperature from Celsius to Fahrenheit"""
    return (celsius * 9/5) + 32
def get_alert_severity_level(alert_type, value):
    """Determine alert severity based on type and value"""
    severity_rules = {
        'temperature': {
            'critical': lambda x: x > 45 or x < -30,
            'high': lambda x: x > 38 or x < -20,
            'medium': lambda x: x > 35 or x < -10,
            'low': lambda x: x > 30 or x < 0
        },
        'humidity': {
            'critical': lambda x: x < 10 or x > 95,
            'high': lambda x: x < 20 or x > 90,
            'medium': lambda x: x < 25 or x > 85,
            'low': lambda x: x < 30 or x > 80
        },
        'wind_speed': {
            'critical': lambda x: x > 100,
            'high': lambda x: x > 70,
            'medium': lambda x: x > 40,
            'low': lambda x: x > 25
        },
        'uv_index': {
            'critical': lambda x: x > 11,
            'high': lambda x: x > 8,
            'medium': lambda x: x > 6,
            'low': lambda x: x > 3
        }
    }
    if alert_type not in severity_rules:
        return 'low'
    rules = severity_rules[alert_type]
    for severity, rule in rules.items():
        if rule(value):
            return severity
    return None
def serialize_datetime_objects(data):
    """Convert datetime and timedelta objects to JSON-serializable formats"""
    if isinstance(data, dict):
        processed_data = {}
        for key, value in data.items():
            if hasattr(value, 'isoformat'):
                processed_data[key] = value.isoformat()
            elif hasattr(value, 'total_seconds'):
                processed_data[key] = value.total_seconds()
            elif isinstance(value, (list, tuple)):
                processed_data[key] = [serialize_datetime_objects(item) for item in value]
            elif isinstance(value, dict):
                processed_data[key] = serialize_datetime_objects(value)
            else:
                processed_data[key] = value
        return processed_data
    elif isinstance(data, (list, tuple)):
        return [serialize_datetime_objects(item) for item in data]
    else:
        return data

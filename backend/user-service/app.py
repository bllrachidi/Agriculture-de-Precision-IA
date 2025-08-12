import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
import logging
from datetime import timedelta
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from shared.config import config
from shared.database import db
from shared.utils import (
    create_error_response,
    create_success_response,
    hash_password,
    verify_password,
    validate_required_fields,
    get_current_timestamp,
    format_timestamp
)
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
app = Flask(__name__)
app.config['JWT_SECRET_KEY'] = config.JWT_SECRET_KEY
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=24)
jwt = JWTManager(app)
CORS(app, origins=config.FRONTEND_URLS, supports_credentials=True)
class UserService:
    def __init__(self):
        pass
    def create_user(self, email, password, name, google_id=None, profile_picture=None):
        """Create a new user"""
        try:
            existing_user = self.get_user_by_email(email)
            if existing_user:
                raise Exception("User with this email already exists")
            password_hash = hash_password(password) if password else None
            user_query = """
            INSERT INTO users (email, password_hash, google_id, name, profile_picture,
                              weather_alerts_enabled, push_notifications_enabled,
                              auto_refresh_enabled, temperature_unit, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            user_id = db.execute_insert(user_query, (
                email,
                password_hash,
                google_id,
                name,
                profile_picture,
                True,
                True,
                True,
                'celsius',
                format_timestamp(get_current_timestamp())
            ))
            logger.info(f"User created with ID: {user_id}")
            return user_id
        except Exception as e:
            logger.error(f"Error creating user: {e}")
            raise
    def get_user_by_email(self, email):
        """Get user by email"""
        try:
            user_query = "SELECT * FROM users WHERE email = %s"
            return db.execute_single(user_query, (email,))
        except Exception as e:
            logger.error(f"Error getting user by email: {e}")
            return None
    def get_user_by_id(self, user_id):
        """Get user by ID"""
        try:
            user_query = "SELECT * FROM users WHERE id = %s"
            return db.execute_single(user_query, (user_id,))
        except Exception as e:
            logger.error(f"Error getting user by ID: {e}")
            return None
    def authenticate_user(self, email, password):
        """Authenticate user with email and password"""
        try:
            user = self.get_user_by_email(email)
            if not user or not user['password_hash']:
                return None
            if verify_password(password, user['password_hash']):
                return user
            return None
        except Exception as e:
            logger.error(f"Error authenticating user: {e}")
            return None
    def update_favorite_city(self, user_id, city_id):
        """Update user's favorite city"""
        try:
            city_query = "SELECT id FROM cities WHERE id = %s"
            city = db.execute_single(city_query, (city_id,))
            if not city:
                raise Exception("City not found")
            update_query = "UPDATE users SET favorite_city_id = %s WHERE id = %s"
            affected_rows = db.execute_update(update_query, (city_id, user_id))
            if affected_rows == 0:
                raise Exception("User not found")
            logger.info(f"Updated favorite city for user {user_id} to city {city_id}")
            return True
        except Exception as e:
            logger.error(f"Error updating favorite city: {e}")
            raise
    def get_user_profile(self, user_id):
        """Get user profile with favorite city info"""
        try:
            profile_query = """
            SELECT u.*, c.name as favorite_city_name, c.country as favorite_city_country
            FROM users u
            LEFT JOIN cities c ON u.favorite_city_id = c.id
            WHERE u.id = %s
            """
            profile = db.execute_single(profile_query, (user_id,))
            if profile:
                profile.pop('password_hash', None)
                profile.pop('google_id', None)
            return profile
        except Exception as e:
            logger.error(f"Error getting user profile: {e}")
            return None
user_service = UserService()
@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return create_success_response({'status': 'healthy', 'service': 'user-service'})
@app.route('/auth/register', methods=['POST'])
def register():
    """Register a new user"""
    try:
        data = request.get_json()
        required_fields = ['email', 'password', 'name']
        is_valid, error_message = validate_required_fields(data, required_fields)
        if not is_valid:
            return create_error_response(error_message, 400)
        user_id = user_service.create_user(
            email=data['email'],
            password=data['password'],
            name=data['name']
        )
        access_token = create_access_token(identity=str(user_id))
        user_profile = user_service.get_user_profile(user_id)
        return create_success_response({
            'user': user_profile,
            'access_token': access_token
        }, "User registered successfully")
    except Exception as e:
        logger.error(f"Error in register: {e}")
        return create_error_response(str(e), 500)
@app.route('/auth/login', methods=['POST'])
def login():
    """Login user"""
    try:
        data = request.get_json()
        required_fields = ['email', 'password']
        is_valid, error_message = validate_required_fields(data, required_fields)
        if not is_valid:
            return create_error_response(error_message, 400)
        user = user_service.authenticate_user(data['email'], data['password'])
        if not user:
            return create_error_response("Invalid email or password", 401)
        access_token = create_access_token(identity=str(user['id']))
        user_profile = user_service.get_user_profile(user['id'])
        return create_success_response({
            'user': user_profile,
            'access_token': access_token
        }, "Login successful")
    except Exception as e:
        logger.error(f"Error in login: {e}")
        return create_error_response(str(e), 500)
@app.route('/auth/profile', methods=['GET'])
@jwt_required()
def get_profile():
    """Get current user profile"""
    try:
        user_id = get_jwt_identity()
        user_profile = user_service.get_user_profile(user_id)
        if not user_profile:
            return create_error_response("User not found", 404)
        return create_success_response(user_profile, "Profile retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting profile: {e}")
        return create_error_response(str(e), 500)
@app.route('/users/favorite-city', methods=['PUT'])
@jwt_required()
def update_favorite_city():
    """Update user's favorite city"""
    try:
        user_id = get_jwt_identity()
        data = request.get_json()
        required_fields = ['city_id']
        is_valid, error_message = validate_required_fields(data, required_fields)
        if not is_valid:
            return create_error_response(error_message, 400)
        user_service.update_favorite_city(user_id, data['city_id'])
        user_profile = user_service.get_user_profile(user_id)
        return create_success_response(user_profile, "Favorite city updated successfully")
    except Exception as e:
        logger.error(f"Error updating favorite city: {e}")
        return create_error_response(str(e), 500)
@app.route('/users/alert-thresholds', methods=['GET'])
@jwt_required()
def get_alert_thresholds():
    """Get user's alert thresholds"""
    try:
        user_id = get_jwt_identity()
        query = """
        SELECT * FROM user_alert_thresholds
        WHERE user_id = %s
        """
        thresholds = db.execute_single(query, (user_id,))
        if not thresholds:
            create_query = """
            INSERT INTO user_alert_thresholds (user_id) VALUES (%s)
            """
            db.execute_query(create_query, (user_id,))
            thresholds = db.execute_single(query, (user_id,))
        if thresholds:
            thresholds.pop('id', None)
            thresholds.pop('user_id', None)
            thresholds.pop('created_at', None)
            thresholds.pop('updated_at', None)
        return create_success_response(thresholds, "Alert thresholds retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting alert thresholds: {e}")
        return create_error_response(str(e), 500)
@app.route('/users/alert-thresholds', methods=['PUT'])
@jwt_required()
def update_alert_thresholds():
    """Update user's alert thresholds"""
    try:
        user_id = get_jwt_identity()
        data = request.get_json()
        if not data:
            return create_error_response("Threshold data is required", 400)
        allowed_fields = [
            'temp_high_critical', 'temp_high_warning', 'temp_low_critical', 'temp_feels_like_diff',
            'humidity_low_critical', 'humidity_low_warning', 'humidity_high_warning',
            'wind_critical', 'wind_high', 'wind_moderate',
            'uv_extreme', 'uv_very_high', 'uv_high',
            'pressure_very_low', 'pressure_low', 'pressure_high',
            'visibility_critical', 'visibility_low',
            'ph_high', 'ph_low', 'moisture_low'
        ]
        update_fields = []
        update_values = []
        for field in allowed_fields:
            if field in data:
                update_fields.append(f"{field} = %s")
                update_values.append(data[field])
        if not update_fields:
            return create_error_response("No valid threshold fields provided", 400)
        update_values.append(user_id)
        update_query = f"""
        INSERT INTO user_alert_thresholds (user_id) VALUES (%s)
        ON DUPLICATE KEY UPDATE {', '.join(update_fields)}
        """
        db.execute_query(update_query, [user_id] + update_values[:-1])
        return create_success_response(
            {"updated_fields": list(data.keys())},
            "Alert thresholds updated successfully"
        )
    except Exception as e:
        logger.error(f"Error updating alert thresholds: {e}")
        return create_error_response(str(e), 500)
@app.route('/users/search', methods=['GET'])
def search_cities():
    """Search cities for location selection"""
    try:
        query = request.args.get('q', '').strip()
        limit = request.args.get('limit', 10, type=int)
        if not query:
            return create_error_response("Search query is required", 400)
        search_query = """
        SELECT id, name, country, lat, lon
        FROM cities
        WHERE name LIKE %s OR country LIKE %s
        ORDER BY name
        LIMIT %s
        """
        search_pattern = f"%{query}%"
        cities = db.execute_query(search_query, (search_pattern, search_pattern, limit))
        return create_success_response(cities, "Cities retrieved successfully")
    except Exception as e:
        logger.error(f"Error searching cities: {e}")
        return create_error_response(str(e), 500)
@app.route('/users/verify-token', methods=['POST'])
@jwt_required()
def verify_token():
    """Verify JWT token"""
    try:
        user_id = get_jwt_identity()
        user_profile = user_service.get_user_profile(user_id)
        if not user_profile:
            return create_error_response("Invalid token", 401)
        return create_success_response({
            'valid': True,
            'user': user_profile
        }, "Token is valid")
    except Exception as e:
        logger.error(f"Error verifying token: {e}")
        return create_error_response("Invalid token", 401)
@app.route('/users/preferences', methods=['PUT'])
@jwt_required()
def update_user_preferences():
    """Update user preferences"""
    try:
        user_id = get_jwt_identity()
        data = request.get_json()
        allowed_fields = ['weather_alerts_enabled', 'push_notifications_enabled',
                         'auto_refresh_enabled', 'temperature_unit']
        updates = {}
        for field in allowed_fields:
            if field in data:
                if field == 'temperature_unit':
                    if data[field] not in ['celsius', 'fahrenheit']:
                        return create_error_response("Invalid temperature unit", 400)
                elif field.endswith('_enabled'):
                    if not isinstance(data[field], bool):
                        return create_error_response(f"Invalid value for {field}", 400)
                updates[field] = data[field]
        if not updates:
            return create_error_response("No valid fields to update", 400)
        set_clause = ", ".join([f"{field} = %s" for field in updates.keys()])
        update_query = f"UPDATE users SET {set_clause} WHERE id = %s"
        values = list(updates.values()) + [user_id]
        db.execute_update(update_query, values)
        user_profile = user_service.get_user_profile(user_id)
        return create_success_response({
            'user': user_profile
        }, "Preferences updated successfully")
    except Exception as e:
        logger.error(f"Error updating user preferences: {e}")
        return create_error_response(str(e), 500)
@app.route('/auth/google', methods=['POST'])
def google_auth():
    """Authenticate with Google OAuth"""
    try:
        data = request.get_json()
        required_fields = ['token']
        is_valid, error_message = validate_required_fields(data, required_fields)
        if not is_valid:
            return create_error_response(error_message, 400)
        try:
            idinfo = id_token.verify_oauth2_token(
                data['token'],
                google_requests.Request(),
                config.GOOGLE_CLIENT_ID
            )
            if idinfo['iss'] not in ['accounts.google.com', 'https://accounts.google.com']:
                raise ValueError('Wrong issuer.')
            google_id = idinfo['sub']
            email = idinfo['email']
            name = idinfo['name']
            profile_picture = idinfo.get('picture')
        except ValueError as e:
            return create_error_response(f"Invalid Google token: {str(e)}", 401)
        existing_user = user_service.get_user_by_email(email)
        if existing_user:
            if not existing_user['google_id']:
                update_query = "UPDATE users SET google_id = %s WHERE id = %s"
                db.execute_update(update_query, (google_id, existing_user['id']))
            user_id = existing_user['id']
        else:
            user_id = user_service.create_user(
                email=email,
                password=None,
                name=name,
                google_id=google_id,
                profile_picture=profile_picture
            )
        access_token = create_access_token(identity=str(user_id))
        user_profile = user_service.get_user_profile(user_id)
        return create_success_response({
            'user': user_profile,
            'access_token': access_token
        }, "Google authentication successful")
    except Exception as e:
        logger.error(f"Error in Google auth: {e}")
        return create_error_response(str(e), 500)
if __name__ == '__main__':
    if not db.test_connection():
        logger.error("Failed to connect to database. Exiting...")
        exit(1)
    logger.info(f"Starting User Service on port {config.USER_SERVICE_PORT}")
    app.run(host='0.0.0.0', port=config.USER_SERVICE_PORT, debug=config.FLASK_DEBUG)

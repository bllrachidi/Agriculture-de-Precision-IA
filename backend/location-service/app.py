import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
import requests
import logging
import math
from shared.config import config
from shared.database import db
from shared.utils import (
    create_error_response,
    create_success_response,
    make_service_request
)
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
app = Flask(__name__)
app.config['JWT_SECRET_KEY'] = config.JWT_SECRET_KEY
jwt = JWTManager(app)
CORS(app, origins=config.FRONTEND_URLS, supports_credentials=True)
class LocationService:
    def __init__(self):
        self.api_key = config.OPENWEATHER_API_KEY
        self.base_url = config.OPENWEATHER_BASE_URL
    def get_city_by_coordinates(self, lat, lon):
        """Get city information using coordinates from OpenWeatherMap"""
        try:
            url = f"{self.base_url}/weather"
            params = {
                'lat': lat,
                'lon': lon,
                'appid': self.api_key,
                'units': 'metric'
            }
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            city_info = {
                'id': data['id'],
                'name': data['name'],
                'country': data['sys']['country'],
                'coordinates': {
                    'lat': data['coord']['lat'],
                    'lon': data['coord']['lon']
                },
                'timezone': data.get('timezone', 0)
            }
            self.store_city(city_info)
            return city_info
        except requests.exceptions.RequestException as e:
            logger.error(f"OpenWeatherMap API error: {e}")
            raise Exception(f"Failed to get city information: {str(e)}")
    def store_city(self, city_info):
        """Store or update city information in database"""
        try:
            city_query = """
            INSERT INTO cities (id, name, country, lat, lon)
            VALUES (%s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            country = VALUES(country),
            lat = VALUES(lat),
            lon = VALUES(lon)
            """
            db.execute_update(city_query, (
                city_info['id'],
                city_info['name'],
                city_info['country'],
                city_info['coordinates']['lat'],
                city_info['coordinates']['lon']
            ))
            logger.info(f"City stored/updated: {city_info['name']} ({city_info['id']})")
        except Exception as e:
            logger.error(f"Error storing city: {e}")
            raise
    def search_cities_by_name(self, query, limit=10):
        """Search cities by name in database"""
        try:
            search_query = """
            SELECT id, name, country, lat, lon
            FROM cities
            WHERE name LIKE %s OR country LIKE %s
            ORDER BY
                CASE
                    WHEN name LIKE %s THEN 1
                    WHEN name LIKE %s THEN 2
                    ELSE 3
                END,
                name
            LIMIT %s
            """
            exact_match = f"{query}%"
            partial_match = f"%{query}%"
            cities = db.execute_query(search_query, (
                partial_match, partial_match, exact_match, partial_match, limit
            ))
            return cities
        except Exception as e:
            logger.error(f"Error searching cities: {e}")
            return []
    def get_nearby_cities(self, lat, lon, radius_km=50, limit=10):
        """Get nearby cities within specified radius"""
        try:
            nearby_query = """
            SELECT id, name, country, lat, lon,
                   (6371 * acos(cos(radians(%s)) * cos(radians(lat)) *
                   cos(radians(lon) - radians(%s)) + sin(radians(%s)) *
                   sin(radians(lat)))) AS distance
            FROM cities
            HAVING distance < %s
            ORDER BY distance
            LIMIT %s
            """
            nearby_cities = db.execute_query(nearby_query, (
                lat, lon, lat, radius_km, limit
            ))
            return nearby_cities
        except Exception as e:
            logger.error(f"Error getting nearby cities: {e}")
            return []
    def reverse_geocode(self, lat, lon):
        """Get location information from coordinates"""
        try:
            nearby_cities = self.get_nearby_cities(lat, lon, radius_km=10, limit=1)
            if nearby_cities:
                closest_city = nearby_cities[0]
                return {
                    'city': closest_city,
                    'source': 'database'
                }
            city_info = self.get_city_by_coordinates(lat, lon)
            return {
                'city': city_info,
                'source': 'api'
            }
        except Exception as e:
            logger.error(f"Error in reverse geocoding: {e}")
            raise
    def validate_coordinates(self, lat, lon):
        """Validate latitude and longitude values"""
        try:
            lat = float(lat)
            lon = float(lon)
            if not (-90 <= lat <= 90):
                return False, "Latitude must be between -90 and 90"
            if not (-180 <= lon <= 180):
                return False, "Longitude must be between -180 and 180"
            return True, None
        except (ValueError, TypeError):
            return False, "Invalid coordinate format"
    def get_popular_cities(self, limit=20):
        """Get popular cities (cities with recent weather data or user favorites)"""
        try:
            popular_query = """
            SELECT DISTINCT c.id, c.name, c.country, c.lat, c.lon,
                   COUNT(wd.id) as weather_requests,
                   COUNT(u.id) as user_favorites
            FROM cities c
            LEFT JOIN weather_data wd ON c.id = wd.city_id
                AND wd.fetched_at > DATE_SUB(NOW(), INTERVAL 7 DAY)
            LEFT JOIN users u ON c.id = u.favorite_city_id
            GROUP BY c.id, c.name, c.country, c.lat, c.lon
            HAVING weather_requests > 0 OR user_favorites > 0
            ORDER BY (weather_requests + user_favorites * 2) DESC
            LIMIT %s
            """
            popular_cities = db.execute_query(popular_query, (limit,))
            return popular_cities
        except Exception as e:
            logger.error(f"Error getting popular cities: {e}")
            return []
location_service = LocationService()
@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return create_success_response({'status': 'healthy', 'service': 'location-service'})
@app.route('/location/coordinates', methods=['GET'])
def get_location_by_coordinates():
    """Get location information by coordinates"""
    try:
        lat = request.args.get('lat')
        lon = request.args.get('lon')
        if not lat or not lon:
            return create_error_response("Latitude and longitude are required", 400)
        is_valid, error_message = location_service.validate_coordinates(lat, lon)
        if not is_valid:
            return create_error_response(error_message, 400)
        lat, lon = float(lat), float(lon)
        location_info = location_service.reverse_geocode(lat, lon)
        return create_success_response(location_info, "Location information retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting location by coordinates: {e}")
        return create_error_response(str(e), 500)
@app.route('/location/search', methods=['GET'])
def search_locations():
    """Search locations by name"""
    try:
        query = request.args.get('q', '').strip()
        limit = request.args.get('limit', 10, type=int)
        if not query:
            return create_error_response("Search query is required", 400)
        if len(query) < 2:
            return create_error_response("Search query must be at least 2 characters", 400)
        cities = location_service.search_cities_by_name(query, limit)
        return create_success_response(cities, "Cities found successfully")
    except Exception as e:
        logger.error(f"Error searching locations: {e}")
        return create_error_response(str(e), 500)
@app.route('/location/nearby', methods=['GET'])
def get_nearby_locations():
    """Get nearby locations"""
    try:
        lat = request.args.get('lat')
        lon = request.args.get('lon')
        radius = request.args.get('radius', 50, type=int)
        limit = request.args.get('limit', 10, type=int)
        if not lat or not lon:
            return create_error_response("Latitude and longitude are required", 400)
        is_valid, error_message = location_service.validate_coordinates(lat, lon)
        if not is_valid:
            return create_error_response(error_message, 400)
        lat, lon = float(lat), float(lon)
        nearby_cities = location_service.get_nearby_cities(lat, lon, radius, limit)
        return create_success_response(nearby_cities, "Nearby cities retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting nearby locations: {e}")
        return create_error_response(str(e), 500)
@app.route('/location/popular', methods=['GET'])
def get_popular_locations():
    """Get popular locations"""
    try:
        limit = request.args.get('limit', 20, type=int)
        popular_cities = location_service.get_popular_cities(limit)
        return create_success_response(popular_cities, "Popular cities retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting popular locations: {e}")
        return create_error_response(str(e), 500)
@app.route('/location/city/<int:city_id>', methods=['GET'])
def get_city_info(city_id):
    """Get detailed city information"""
    try:
        city_query = "SELECT * FROM cities WHERE id = %s"
        city_info = db.execute_single(city_query, (city_id,))
        if not city_info:
            return create_error_response("City not found", 404)
        return create_success_response(city_info, "City information retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting city info: {e}")
        return create_error_response(str(e), 500)
@app.route('/location/validate', methods=['POST'])
def validate_coordinates():
    """Validate coordinates"""
    try:
        data = request.get_json()
        lat = data.get('lat')
        lon = data.get('lon')
        if lat is None or lon is None:
            return create_error_response("Latitude and longitude are required", 400)
        is_valid, error_message = location_service.validate_coordinates(lat, lon)
        if not is_valid:
            return create_error_response(error_message, 400)
        return create_success_response({
            'valid': True,
            'lat': float(lat),
            'lon': float(lon)
        }, "Coordinates are valid")
    except Exception as e:
        logger.error(f"Error validating coordinates: {e}")
        return create_error_response(str(e), 500)
if __name__ == '__main__':
    if not db.test_connection():
        logger.error("Failed to connect to database. Exiting...")
        exit(1)
    logger.info(f"Starting Location Service on port {config.LOCATION_SERVICE_PORT}")
    app.run(host='0.0.0.0', port=config.LOCATION_SERVICE_PORT, debug=config.FLASK_DEBUG)

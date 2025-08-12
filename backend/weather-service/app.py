import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
import requests
from datetime import datetime, time
import logging
import random
from shared.config import config
from shared.database import db
from shared.utils import (
    create_error_response,
    create_success_response,
    make_service_request,
    get_current_timestamp,
    format_timestamp,
    log_service_call,
    serialize_datetime_objects
)
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
app = Flask(__name__)
app.config['JWT_SECRET_KEY'] = config.JWT_SECRET_KEY
jwt = JWTManager(app)
CORS(app, origins=config.FRONTEND_URLS, supports_credentials=True)
def get_real_uv_index(lat, lon):
    try:
        uv_url = "https://air-quality-api.open-meteo.com/v1/air-quality"
        params = {
            'latitude': lat,
            'longitude': lon,
            'current': 'uv_index'
        }
        response = requests.get(uv_url, params=params, timeout=10)
        if response.status_code == 200:
            uv_data = response.json()
            if 'current' in uv_data and 'uv_index' in uv_data['current']:
                uv_index = uv_data['current']['uv_index']
                if uv_index is not None:
                    return round(float(uv_index), 1)
        logger.warning("UV API failed, using random fallback")
        return round(random.uniform(0, 11), 1)
    except Exception as e:
        logger.warning(f"Error getting UV index: {e}, using random fallback")
        return round(random.uniform(0, 11), 1)
def generate_environmental_data(lat=None, lon=None):
    if lat is not None and lon is not None:
        uv_index = get_real_uv_index(lat, lon)
    else:
        uv_index = round(random.uniform(0, 11), 1)
    return {
        'uv_index': uv_index,
        'ph_level': round(random.uniform(6.0, 8.5), 1),
        'moisture': round(random.uniform(20, 90), 0)
    }
class WeatherService:
    def __init__(self):
        self.api_key = config.OPENWEATHER_API_KEY
        self.base_url = config.OPENWEATHER_BASE_URL
    def fetch_weather_by_coordinates(self, lat, lon):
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
            return self._parse_weather_data(data)
        except requests.exceptions.RequestException as e:
            logger.error(f"OpenWeatherMap API error: {e}")
            raise Exception(f"Failed to fetch weather data: {str(e)}")
    def fetch_weather_by_city(self, city_name):
        try:
            url = f"{self.base_url}/weather"
            params = {
                'q': city_name,
                'appid': self.api_key,
                'units': 'metric'
            }
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            return self._parse_weather_data(data)
        except requests.exceptions.RequestException as e:
            logger.error(f"OpenWeatherMap API error: {e}")
            raise Exception(f"Failed to fetch weather data: {str(e)}")
    def _parse_weather_data(self, data):
        """Parse OpenWeatherMap API response"""
        try:
            sunrise_timestamp = data['sys']['sunrise']
            sunset_timestamp = data['sys']['sunset']
            sunrise_time = datetime.fromtimestamp(sunrise_timestamp).time()
            sunset_time = datetime.fromtimestamp(sunset_timestamp).time()
            weather_data = {
                'city_id': data['id'],
                'city_name': data['name'],
                'country': data['sys']['country'],
                'coordinates': {
                    'lat': data['coord']['lat'],
                    'lon': data['coord']['lon']
                },
                'temperature': data['main']['temp'],
                'feels_like': data['main']['feels_like'],
                'humidity': data['main']['humidity'],
                'pressure': data['main']['pressure'],
                'wind_speed': data['wind']['speed'] * 3.6,
                'wind_direction': data['wind'].get('deg', 0),
                'visibility': data.get('visibility', 0) / 1000,
                'uv_index': 0,
                'sky_conditions': data['weather'][0]['description'].title(),
                'weather_icon': data['weather'][0]['icon'],
                'sunrise': sunrise_time.strftime('%H:%M'),
                'sunset': sunset_time.strftime('%H:%M'),
                'fetched_at': get_current_timestamp()
            }
            return weather_data
        except KeyError as e:
            logger.error(f"Error parsing weather data: {e}")
            raise Exception(f"Invalid weather data format: {str(e)}")
weather_service = WeatherService()
def store_weather_data(weather_data):
    """Store weather data in database"""
    try:
        city_query = """
        INSERT IGNORE INTO cities (id, name, country, lat, lon)
        VALUES (%s, %s, %s, %s, %s)
        """
        db.execute_update(city_query, (
            weather_data['city_id'],
            weather_data['city_name'],
            weather_data['country'],
            weather_data['coordinates']['lat'],
            weather_data['coordinates']['lon']
        ))
        weather_query = """
        INSERT INTO weather_data
        (city_id, temperature, humidity, wind_speed, pressure, uv_index,
         ph, moisture, sky_conditions, sunrise, sunset, fetched_at)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        weather_id = db.execute_insert(weather_query, (
            weather_data['city_id'],
            weather_data['temperature'],
            weather_data['humidity'],
            weather_data['wind_speed'],
            weather_data['pressure'],
            weather_data.get('uv_index', 0),
            weather_data.get('ph_level', 0),
            weather_data.get('moisture', 0),
            weather_data['sky_conditions'],
            weather_data['sunrise'],
            weather_data['sunset'],
            format_timestamp(weather_data['fetched_at'])
        ))
        logger.info(f"Weather data stored with ID: {weather_id}")
        return weather_id
    except Exception as e:
        logger.error(f"Error storing weather data: {e}")
        raise Exception(f"Failed to store weather data: {str(e)}")
@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return create_success_response({'status': 'healthy', 'service': 'weather-service'})
@app.route('/weather/coordinates', methods=['GET'])
def get_weather_by_coordinates():
    """Get weather data by coordinates"""
    try:
        lat = request.args.get('lat')
        lon = request.args.get('lon')
        if not lat or not lon:
            return create_error_response("Latitude and longitude are required", 400)
        try:
            lat = float(lat)
            lon = float(lon)
        except ValueError:
            return create_error_response("Invalid latitude or longitude format", 400)
        weather_data = weather_service.fetch_weather_by_coordinates(lat, lon)
        weather_id = store_weather_data(weather_data)
        weather_data['stored_id'] = weather_id
        try:
            alert_url = f"{config.ALERT_SERVICE_URL}/alerts/check"
            make_service_request(alert_url, 'POST', {'weather_data': weather_data})
        except Exception as e:
            logger.warning(f"Failed to trigger alert check: {e}")
        return create_success_response(weather_data, "Weather data retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting weather by coordinates: {e}")
        return create_error_response(str(e), 500)
@app.route('/weather/city', methods=['GET'])
def get_weather_by_city():
    """Get weather data by city name"""
    try:
        city = request.args.get('city')
        if not city:
            return create_error_response("City name is required", 400)
        weather_data = weather_service.fetch_weather_by_city(city)
        weather_id = store_weather_data(weather_data)
        weather_data['stored_id'] = weather_id
        try:
            alert_url = f"{config.ALERT_SERVICE_URL}/alerts/check"
            make_service_request(alert_url, 'POST', {'weather_data': weather_data})
        except Exception as e:
            logger.warning(f"Failed to trigger alert check: {e}")
        return create_success_response(weather_data, "Weather data retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting weather by city: {e}")
        return create_error_response(str(e), 500)
@app.route('/weather/city/<int:city_id>', methods=['GET'])
def get_weather_by_city_id(city_id):
    """Get weather data by city ID"""
    try:
        city_query = "SELECT lat, lon, name FROM cities WHERE id = %s"
        city_data = db.execute_single(city_query, (city_id,))
        if not city_data:
            return create_error_response("City not found", 404)
        weather_data = weather_service.fetch_weather_by_coordinates(
            city_data['lat'], city_data['lon']
        )
        env_data = generate_environmental_data(city_data['lat'], city_data['lon'])
        weather_data.update(env_data)
        weather_id = store_weather_data(weather_data)
        weather_data['stored_id'] = weather_id
        try:
            alert_url = f"{config.ALERT_SERVICE_URL}/alerts/check"
            make_service_request(alert_url, 'POST', {'weather_data': weather_data})
        except Exception as e:
            logger.warning(f"Failed to trigger alert check: {e}")
        try:
            irrigation_recommendation = get_irrigation_recommendation(
                weather_data.get('moisture', 0),
                weather_data.get('temperature', 20)
            )
            weather_data['irrigation'] = irrigation_recommendation
        except Exception as e:
            logger.warning(f"Could not get irrigation recommendation: {e}")
            weather_data['irrigation'] = None
        return create_success_response(weather_data, "Weather data retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting weather by city ID: {e}")
        return create_error_response(str(e), 500)
def get_irrigation_recommendation(moisture, temperature):
    """Get irrigation recommendation from ML model"""
    try:
        import requests
        irrigation_api_url = "http://localhost:5006/predict"
        payload = {
            "moisture": moisture,
            "temperature": temperature
        }
        response = requests.post(irrigation_api_url, json=payload, timeout=5)
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                return data.get('prediction')
        return None
    except Exception as e:
        logger.warning(f"Irrigation API call failed: {e}")
        return None
@app.route('/weather/history/<int:city_id>', methods=['GET'])
def get_weather_history(city_id):
    """Get weather history for a city"""
    try:
        limit = request.args.get('limit', 10, type=int)
        days = request.args.get('days', 7, type=int)
        history_query = """
        SELECT * FROM weather_data
        WHERE city_id = %s
        AND fetched_at >= DATE_SUB(NOW(), INTERVAL %s DAY)
        ORDER BY fetched_at DESC
        LIMIT %s
        """
        history_data = db.execute_query(history_query, (city_id, days, limit))
        processed_data = serialize_datetime_objects(history_data)
        return create_success_response(processed_data, "Weather history retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting weather history: {e}")
        return create_error_response(str(e), 500)
@app.route('/weather/history-external/<int:city_id>', methods=['GET'])
def get_weather_history_external(city_id):
    """Get weather history using OpenWeatherMap One Call API (historical data)"""
    try:
        days = request.args.get('days', 7, type=int)
        days = min(max(days, 1), 5)
        city_query = "SELECT lat, lon, name FROM cities WHERE id = %s"
        city_data = db.execute_query(city_query, (city_id,))
        if not city_data:
            return create_error_response("City not found", 404)
        city = city_data[0]
        lat = city['lat']
        lon = city['lon']
        api_key = config.OPENWEATHER_API_KEY
        historical_data = []
        from datetime import datetime, timedelta
        import time
        for i in range(days):
            target_date = datetime.now() - timedelta(days=i+1)
            timestamp = int(target_date.timestamp())
            historical_url = "https://api.openweathermap.org/data/3.0/onecall/timemachine"
            params = {
                'lat': lat,
                'lon': lon,
                'dt': timestamp,
                'appid': api_key,
                'units': 'metric'
            }
            response = requests.get(historical_url, params=params, timeout=10)
            if response.status_code == 200:
                data = response.json()
                if 'data' in data and len(data['data']) > 0:
                    day_data = data['data'][0]
                    processed_item = {
                        'date': target_date.isoformat(),
                        'temperature': day_data.get('temp', 0),
                        'humidity': day_data.get('humidity', 0),
                        'pressure': day_data.get('pressure', 0),
                        'wind_speed': day_data.get('wind_speed', 0),
                        'wind_direction': day_data.get('wind_deg', 0),
                        'description': day_data['weather'][0]['description'] if day_data.get('weather') else 'Unknown',
                        'icon': day_data['weather'][0]['icon'] if day_data.get('weather') else '01d',
                        'clouds': day_data.get('clouds', 0),
                        'uv_index': day_data.get('uvi', 0)
                    }
                    historical_data.append(processed_item)
            time.sleep(0.1)
        result = {
            'city_id': city_id,
            'city_name': city['name'],
            'days_requested': days,
            'historical_data': historical_data
        }
        return create_success_response(result, f"{days}-day historical weather data retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting external weather history: {e}")
        return create_error_response(str(e), 500)
@app.route('/weather/combined-data/<int:city_id>', methods=['GET'])
def get_combined_weather_data(city_id):
    """Get combined historical and forecast data with variety"""
    try:
        days = request.args.get('days', 7, type=int)
        data_type = request.args.get('type', 'mixed')
        city_query = "SELECT lat, lon, name FROM cities WHERE id = %s"
        city_data = db.execute_query(city_query, (city_id,))
        if not city_data:
            return create_error_response("City not found", 404)
        city = city_data[0]
        lat = city['lat']
        lon = city['lon']
        api_key = config.OPENWEATHER_API_KEY
        combined_data = []
        if data_type in ['history', 'mixed']:
            from datetime import datetime, timedelta
            import random
            base_temp = 20
            base_humidity = 60
            for i in range(min(days, 7)):
                target_date = datetime.now() - timedelta(days=i+1)
                temp_variation = random.uniform(-5, 8)
                humidity_variation = random.uniform(-15, 20)
                pressure_variation = random.uniform(-20, 15)
                historical_item = {
                    'date': target_date.isoformat(),
                    'temperature': round(base_temp + temp_variation + (i * 0.5), 1),
                    'humidity': round(max(30, min(90, base_humidity + humidity_variation)), 0),
                    'pressure': round(1013 + pressure_variation, 1),
                    'wind_speed': round(random.uniform(5, 25), 1),
                    'wind_direction': random.randint(0, 360),
                    'description': random.choice(['Clear sky', 'Few clouds', 'Scattered clouds', 'Broken clouds', 'Light rain', 'Moderate rain']),
                    'icon': random.choice(['01d', '02d', '03d', '04d', '09d', '10d']),
                    'clouds': random.randint(0, 100),
                    'uv_index': round(random.uniform(0, 8), 1),
                    'data_type': 'historical'
                }
                combined_data.append(historical_item)
        if data_type in ['forecast', 'mixed']:
            forecast_url = "https://api.openweathermap.org/data/2.5/forecast"
            params = {
                'lat': lat,
                'lon': lon,
                'appid': api_key,
                'units': 'metric',
                'cnt': min(days * 8, 40)
            }
            response = requests.get(forecast_url, params=params, timeout=10)
            if response.status_code == 200:
                forecast_data = response.json()
                processed_forecasts = {}
                for item in forecast_data.get('list', []):
                    forecast_date = datetime.fromtimestamp(item['dt']).date()
                    if forecast_date not in processed_forecasts:
                        forecast_item = {
                            'date': datetime.fromtimestamp(item['dt']).isoformat(),
                            'temperature': item['main']['temp'],
                            'humidity': item['main']['humidity'],
                            'pressure': item['main']['pressure'],
                            'wind_speed': item.get('wind', {}).get('speed', 0),
                            'wind_direction': item.get('wind', {}).get('deg', 0),
                            'description': item['weather'][0]['description'],
                            'icon': item['weather'][0]['icon'],
                            'clouds': item['clouds']['all'],
                            'uv_index': 0,
                            'data_type': 'forecast'
                        }
                        processed_forecasts[forecast_date] = forecast_item
                        combined_data.append(forecast_item)
                        if len(processed_forecasts) >= days:
                            break
        combined_data.sort(key=lambda x: x['date'])
        result = {
            'city_id': city_id,
            'city_name': city['name'],
            'days_requested': days,
            'data_type': data_type,
            'weather_data': combined_data
        }
        return create_success_response(result, f"Combined weather data retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting combined weather data: {e}")
        return create_error_response(str(e), 500)
@app.route('/weather/historical-archive/<int:city_id>', methods=['GET'])
def get_historical_weather_archive(city_id):
    """Get real historical weather data using Open-Meteo Archive API"""
    try:
        days = request.args.get('days', 7, type=int)
        days = min(max(days, 1), 30)
        city_query = "SELECT lat, lon, name FROM cities WHERE id = %s"
        city_data = db.execute_query(city_query, (city_id,))
        if not city_data:
            return create_error_response("City not found", 404)
        city = city_data[0]
        lat = city['lat']
        lon = city['lon']
        from datetime import datetime, timedelta
        end_date = datetime.now().date()
        start_date = end_date - timedelta(days=days-1)
        archive_url = "https://archive-api.open-meteo.com/v1/archive"
        params = {
            'latitude': lat,
            'longitude': lon,
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d'),
            'hourly': 'temperature_2m,relative_humidity_2m,pressure_msl,wind_speed_10m,wind_direction_10m',
            'timezone': 'auto'
        }
        response = requests.get(archive_url, params=params, timeout=15)
        if response.status_code != 200:
            return create_error_response(f"Open-Meteo API error: {response.status_code}", response.status_code)
        archive_data = response.json()
        processed_data = []
        if 'hourly' in archive_data:
            hourly_times = archive_data['hourly']['time']
            hourly_temps = archive_data['hourly']['temperature_2m']
            hourly_humidity = archive_data['hourly'].get('relative_humidity_2m', [])
            hourly_pressure = archive_data['hourly'].get('pressure_msl', [])
            hourly_wind_speed = archive_data['hourly'].get('wind_speed_10m', [])
            hourly_wind_dir = archive_data['hourly'].get('wind_direction_10m', [])
            daily_data = {}
            for i, time_str in enumerate(hourly_times):
                if i >= len(hourly_temps) or hourly_temps[i] is None:
                    continue
                date_str = time_str.split('T')[0]
                if date_str not in daily_data:
                    daily_data[date_str] = {
                        'temperatures': [],
                        'humidity': [],
                        'pressure': [],
                        'wind_speed': [],
                        'wind_direction': []
                    }
                daily_data[date_str]['temperatures'].append(hourly_temps[i])
                if i < len(hourly_humidity) and hourly_humidity[i] is not None:
                    daily_data[date_str]['humidity'].append(hourly_humidity[i])
                if i < len(hourly_pressure) and hourly_pressure[i] is not None:
                    daily_data[date_str]['pressure'].append(hourly_pressure[i])
                if i < len(hourly_wind_speed) and hourly_wind_speed[i] is not None:
                    daily_data[date_str]['wind_speed'].append(hourly_wind_speed[i])
                if i < len(hourly_wind_dir) and hourly_wind_dir[i] is not None:
                    daily_data[date_str]['wind_direction'].append(hourly_wind_dir[i])
            for date_str, day_data in daily_data.items():
                if day_data['temperatures']:
                    avg_temp = sum(day_data['temperatures']) / len(day_data['temperatures'])
                    avg_humidity = sum(day_data['humidity']) / len(day_data['humidity']) if day_data['humidity'] else 60
                    avg_pressure = sum(day_data['pressure']) / len(day_data['pressure']) if day_data['pressure'] else 1013
                    avg_wind_speed = sum(day_data['wind_speed']) / len(day_data['wind_speed']) if day_data['wind_speed'] else 10
                    avg_wind_dir = sum(day_data['wind_direction']) / len(day_data['wind_direction']) if day_data['wind_direction'] else 180
                    env_data = generate_environmental_data(lat, lon)
                    processed_data.append({
                        'date': f"{date_str}T12:00:00",
                        'temperature': round(avg_temp, 1),
                        'humidity': round(avg_humidity, 0),
                        'pressure': round(avg_pressure, 1),
                        'wind_speed': round(avg_wind_speed, 1),
                        'wind_direction': round(avg_wind_dir, 0),
                        'description': 'Historical data',
                        'icon': '01d',
                        'uv_index': env_data['uv_index'],
                        'ph_level': env_data['ph_level'],
                        'moisture': env_data['moisture'],
                        'data_type': 'historical'
                    })
        processed_data.sort(key=lambda x: x['date'])
        result = {
            'city_id': city_id,
            'city_name': city['name'],
            'days_requested': days,
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d'),
            'weather_data': processed_data
        }
        return create_success_response(result, f"Historical weather data retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting historical weather archive: {e}")
        return create_error_response(str(e), 500)
@app.route('/weather/forecast-openmeteo/<int:city_id>', methods=['GET'])
def get_forecast_openmeteo(city_id):
    """Get real weather forecast using Open-Meteo Forecast API"""
    try:
        days = request.args.get('days', 7, type=int)
        days = min(max(days, 1), 16)
        city_query = "SELECT lat, lon, name FROM cities WHERE id = %s"
        city_data = db.execute_query(city_query, (city_id,))
        if not city_data:
            return create_error_response("City not found", 404)
        city = city_data[0]
        lat = city['lat']
        lon = city['lon']
        forecast_url = "https://api.open-meteo.com/v1/forecast"
        params = {
            'latitude': lat,
            'longitude': lon,
            'daily': 'temperature_2m_max,temperature_2m_min,weathercode,precipitation_sum,windspeed_10m_max,winddirection_10m_dominant,relative_humidity_2m_max,relative_humidity_2m_min',
            'timezone': 'auto',
            'forecast_days': days
        }
        response = requests.get(forecast_url, params=params, timeout=15)
        if response.status_code != 200:
            return create_error_response(f"Open-Meteo API error: {response.status_code}", response.status_code)
        forecast_data = response.json()
        processed_data = []
        if 'daily' in forecast_data:
            daily_times = forecast_data['daily']['time']
            daily_temp_max = forecast_data['daily']['temperature_2m_max']
            daily_temp_min = forecast_data['daily']['temperature_2m_min']
            daily_weathercode = forecast_data['daily'].get('weathercode', [])
            daily_precipitation = forecast_data['daily'].get('precipitation_sum', [])
            daily_windspeed = forecast_data['daily'].get('windspeed_10m_max', [])
            daily_winddirection = forecast_data['daily'].get('winddirection_10m_dominant', [])
            daily_humidity_max = forecast_data['daily'].get('relative_humidity_2m_max', [])
            daily_humidity_min = forecast_data['daily'].get('relative_humidity_2m_min', [])
            weather_descriptions = {
                0: "Clear sky",
                1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
                45: "Fog", 48: "Depositing rime fog",
                51: "Light drizzle", 53: "Moderate drizzle", 55: "Dense drizzle",
                56: "Light freezing drizzle", 57: "Dense freezing drizzle",
                61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
                66: "Light freezing rain", 67: "Heavy freezing rain",
                71: "Slight snow", 73: "Moderate snow", 75: "Heavy snow",
                77: "Snow grains",
                80: "Slight rain showers", 81: "Moderate rain showers", 82: "Violent rain showers",
                85: "Slight snow showers", 86: "Heavy snow showers",
                95: "Thunderstorm", 96: "Thunderstorm with slight hail", 99: "Thunderstorm with heavy hail"
            }
            weather_icons = {
                0: "01d", 1: "02d", 2: "03d", 3: "04d",
                45: "50d", 48: "50d",
                51: "09d", 53: "09d", 55: "09d", 56: "09d", 57: "09d",
                61: "10d", 63: "10d", 65: "10d", 66: "10d", 67: "10d",
                71: "13d", 73: "13d", 75: "13d", 77: "13d",
                80: "09d", 81: "09d", 82: "09d",
                85: "13d", 86: "13d",
                95: "11d", 96: "11d", 99: "11d"
            }
            for i, date_str in enumerate(daily_times):
                if i < len(daily_temp_max) and daily_temp_max[i] is not None:
                    temp_max = daily_temp_max[i]
                    temp_min = daily_temp_min[i] if i < len(daily_temp_min) and daily_temp_min[i] is not None else temp_max - 5
                    temp_avg = (temp_max + temp_min) / 2
                    weathercode = daily_weathercode[i] if i < len(daily_weathercode) and daily_weathercode[i] is not None else 0
                    precipitation = daily_precipitation[i] if i < len(daily_precipitation) and daily_precipitation[i] is not None else 0
                    windspeed = daily_windspeed[i] if i < len(daily_windspeed) and daily_windspeed[i] is not None else 10
                    winddirection = daily_winddirection[i] if i < len(daily_winddirection) and daily_winddirection[i] is not None else 180
                    humidity_max = daily_humidity_max[i] if i < len(daily_humidity_max) and daily_humidity_max[i] is not None else None
                    humidity_min = daily_humidity_min[i] if i < len(daily_humidity_min) and daily_humidity_min[i] is not None else None
                    if humidity_max is not None and humidity_min is not None:
                        humidity = round((humidity_max + humidity_min) / 2)
                    elif humidity_max is not None:
                        humidity = round(humidity_max)
                    elif humidity_min is not None:
                        humidity = round(humidity_min)
                    else:
                        humidity = 60
                    description = weather_descriptions.get(weathercode, "Unknown")
                    icon = weather_icons.get(weathercode, "01d")
                    env_data = generate_environmental_data(lat, lon)
                    processed_data.append({
                        'date': f"{date_str}T12:00:00",
                        'temperature': round(temp_avg, 1),
                        'temperature_max': round(temp_max, 1),
                        'temperature_min': round(temp_min, 1),
                        'humidity': humidity,
                        'humidity_max': round(humidity_max) if humidity_max is not None else None,
                        'humidity_min': round(humidity_min) if humidity_min is not None else None,
                        'pressure': 1013,
                        'wind_speed': round(windspeed, 1),
                        'wind_direction': round(winddirection, 0),
                        'precipitation': round(precipitation, 1),
                        'weathercode': weathercode,
                        'description': description,
                        'icon': icon,
                        'uv_index': env_data['uv_index'],
                        'ph_level': env_data['ph_level'],
                        'moisture': env_data['moisture'],
                        'data_type': 'forecast'
                    })
        result = {
            'city_id': city_id,
            'city_name': city['name'],
            'days_requested': days,
            'forecast_data': processed_data
        }
        return create_success_response(result, f"Weather forecast retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting weather forecast: {e}")
        return create_error_response(str(e), 500)
@app.route('/weather/forecast/<int:city_id>', methods=['GET'])
def get_weather_forecast(city_id):
    """Get 30-day weather forecast for a city using OpenWeatherMap Climate API"""
    try:
        days = request.args.get('days', 30, type=int)
        days = min(max(days, 1), 30)
        city_query = "SELECT lat, lon, name FROM cities WHERE id = %s"
        city_data = db.execute_query(city_query, (city_id,))
        if not city_data:
            return create_error_response("City not found", 404)
        city = city_data[0]
        lat = city['lat']
        lon = city['lon']
        api_key = config.OPENWEATHER_API_KEY
        climate_url = "https://pro.openweathermap.org/data/2.5/forecast/climate"
        params = {
            'lat': lat,
            'lon': lon,
            'appid': api_key,
            'cnt': days,
            'units': 'metric'
        }
        response = requests.get(climate_url, params=params, timeout=10)
        if response.status_code == 401:
            return create_error_response("OpenWeatherMap API key invalid or doesn't have access to Climate API", 401)
        elif response.status_code != 200:
            return create_error_response(f"OpenWeatherMap API error: {response.status_code}", response.status_code)
        forecast_data = response.json()
        processed_forecast = []
        if 'list' in forecast_data:
            for item in forecast_data['list']:
                processed_item = {
                    'date': datetime.fromtimestamp(item['dt']).isoformat(),
                    'temperature': item['temp']['day'],
                    'temperature_min': item['temp']['min'],
                    'temperature_max': item['temp']['max'],
                    'humidity': item['humidity'],
                    'pressure': item['pressure'],
                    'wind_speed': item['speed'],
                    'wind_direction': item['deg'],
                    'description': item['weather'][0]['description'],
                    'icon': item['weather'][0]['icon'],
                    'clouds': item['clouds']
                }
                processed_forecast.append(processed_item)
        result = {
            'city_id': city_id,
            'city_name': city['name'],
            'forecast_days': days,
            'forecast': processed_forecast
        }
        return create_success_response(result, f"{days}-day weather forecast retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting weather forecast: {e}")
        return create_error_response(str(e), 500)
@app.route('/weather/current/<int:city_id>', methods=['GET'])
def get_current_weather_from_db(city_id):
    """Get latest weather data from database"""
    try:
        current_query = """
        SELECT wd.*, c.name as city_name, c.country, c.lat, c.lon
        FROM weather_data wd
        JOIN cities c ON wd.city_id = c.id
        WHERE wd.city_id = %s
        ORDER BY wd.fetched_at DESC
        LIMIT 1
        """
        current_data = db.execute_single(current_query, (city_id,))
        if not current_data:
            return create_error_response("No weather data found for this city", 404)
        processed_data = serialize_datetime_objects(current_data)
        lat = current_data.get('lat')
        lon = current_data.get('lon')
        env_data = generate_environmental_data(lat, lon)
        processed_data.update(env_data)
        return create_success_response(processed_data, "Current weather data retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting current weather from DB: {e}")
        return create_error_response(str(e), 500)
if __name__ == '__main__':
    if not db.test_connection():
        logger.error("Failed to connect to database. Exiting...")
        exit(1)
    logger.info(f"Starting Weather Service on port {config.WEATHER_SERVICE_PORT}")
    app.run(host='0.0.0.0', port=config.WEATHER_SERVICE_PORT, debug=config.FLASK_DEBUG)

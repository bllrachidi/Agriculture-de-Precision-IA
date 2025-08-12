import os
from dotenv import load_dotenv
load_dotenv()
class Config:
    DB_HOST = os.getenv('DB_HOST', 'localhost')
    DB_PORT = int(os.getenv('DB_PORT', 3306))
    DB_NAME = os.getenv('DB_NAME', 'weather_app')
    DB_USER = os.getenv('DB_USER', 'root')
    DB_PASSWORD = os.getenv('DB_PASSWORD', '')
    if DB_PASSWORD in ['""', "''"]:
        DB_PASSWORD = ''
    DATABASE_URL = f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    OPENWEATHER_API_KEY = os.getenv('OPENWEATHER_API_KEY')
    OPENWEATHER_BASE_URL = os.getenv('OPENWEATHER_BASE_URL', 'https://api.openweathermap.org/data/2.5')
    GROQ_API_KEY = os.getenv('GROQ_API_KEY')
    GROQ_MODEL = os.getenv('GROQ_MODEL', 'meta-llama/llama-4-scout-17b-16e-instruct')
    WEATHER_SERVICE_PORT = int(os.getenv('WEATHER_SERVICE_PORT', 5001))
    USER_SERVICE_PORT = int(os.getenv('USER_SERVICE_PORT', 5002))
    ALERT_SERVICE_PORT = int(os.getenv('ALERT_SERVICE_PORT', 5003))
    CHATBOT_SERVICE_PORT = int(os.getenv('CHATBOT_SERVICE_PORT', 5004))
    LOCATION_SERVICE_PORT = int(os.getenv('LOCATION_SERVICE_PORT', 5005))
    IRRIGATION_SERVICE_PORT = int(os.getenv('IRRIGATION_SERVICE_PORT', 5006))
    AGENT_TIME_REPETITION = int(os.getenv('AGENT_TIME_REPETITION', 300))
    ALERT_THEME = os.getenv('ALERT_THEME', 'weather_monitoring')
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY', 'dev-secret-key')
    JWT_ACCESS_TOKEN_EXPIRES = 3600
    GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID')
    GOOGLE_CLIENT_SECRET = os.getenv('GOOGLE_CLIENT_SECRET')
    FLASK_ENV = os.getenv('FLASK_ENV', 'development')
    FLASK_DEBUG = os.getenv('FLASK_DEBUG', 'True').lower() == 'true'
    FRONTEND_URL = os.getenv('FRONTEND_URL', 'http://localhost:8080')
    FRONTEND_URLS = [
        'http://localhost:8080',
        'http://localhost:5173',
        'http://localhost:3000',
        'http://127.0.0.1:8080',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:3000'
    ]
    @property
    def WEATHER_SERVICE_URL(self):
        return f"http://localhost:{self.WEATHER_SERVICE_PORT}"
    @property
    def USER_SERVICE_URL(self):
        return f"http://localhost:{self.USER_SERVICE_PORT}"
    @property
    def ALERT_SERVICE_URL(self):
        return f"http://localhost:{self.ALERT_SERVICE_PORT}"
    @property
    def CHATBOT_SERVICE_URL(self):
        return f"http://localhost:{self.CHATBOT_SERVICE_PORT}"
    @property
    def LOCATION_SERVICE_URL(self):
        return f"http://localhost:{self.LOCATION_SERVICE_PORT}"
config = Config()

import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, jwt_required, get_jwt_identity
import logging
from groq import Groq
from shared.config import config
from shared.database import db
from shared.utils import (
    create_error_response,
    create_success_response,
    make_service_request,
    get_current_timestamp,
    format_timestamp
)
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
app = Flask(__name__)
app.config['JWT_SECRET_KEY'] = config.JWT_SECRET_KEY
jwt = JWTManager(app)
CORS(app, origins=config.FRONTEND_URLS, supports_credentials=True)
class ChatbotService:
    def __init__(self):
        self.groq_client = Groq(api_key=config.GROQ_API_KEY)
        self.model = config.GROQ_MODEL
        self.system_prompt = """Tu es un assistant météorologique intelligent et amical. Tu aides les utilisateurs avec des questions sur la météo, les conditions climatiques, et les alertes météorologiques.
Tes capacités incluent:
- Expliquer les conditions météorologiques actuelles
- Donner des conseils basés sur la météo
- Expliquer les alertes météorologiques
- Fournir des recommandations vestimentaires
- Expliquer les phénomènes météorologiques
- Donner des conseils de sécurité météorologique
Réponds toujours en français, sois concis mais informatif, et utilise des emojis appropriés pour rendre tes réponses plus engageantes. Si tu n'as pas d'informations météorologiques spécifiques, demande à l'utilisateur de préciser sa localisation ou consulte les données météo disponibles."""
    def get_weather_context(self, user_id=None, city_id=None):
        """Get weather context for the conversation"""
        try:
            context = ""
            if user_id:
                try:
                    user_url = f"{config.USER_SERVICE_URL}/auth/profile"
                    headers = {'Authorization': f'Bearer {request.headers.get("Authorization", "").replace("Bearer ", "")}'}
                    user_response = make_service_request(user_url, 'GET', headers=headers)
                    if not user_response.get('error'):
                        user_data = user_response.get('data', {})
                        favorite_city_id = user_data.get('favorite_city_id')
                        favorite_city_name = user_data.get('favorite_city_name')
                        if favorite_city_id:
                            city_id = favorite_city_id
                            context += f"Ville favorite de l'utilisateur: {favorite_city_name}\n"
                except Exception as e:
                    logger.warning(f"Could not get user context: {e}")
            if city_id:
                try:
                    weather_url = f"{config.WEATHER_SERVICE_URL}/weather/current/{city_id}"
                    weather_response = make_service_request(weather_url, 'GET')
                    if not weather_response.get('error'):
                        weather_data = weather_response.get('data', {})
                        context += f"""
Données météo actuelles:
- Ville: {weather_data.get('city_name', 'N/A')}
- Température: {weather_data.get('temperature', 'N/A')}°C
- Humidité: {weather_data.get('humidity', 'N/A')}%
- Vent: {weather_data.get('wind_speed', 'N/A')} km/h
- Pression: {weather_data.get('pressure', 'N/A')} hPa
- Conditions: {weather_data.get('sky_conditions', 'N/A')}
- Lever du soleil: {weather_data.get('sunrise', 'N/A')}
- Coucher du soleil: {weather_data.get('sunset', 'N/A')}
"""
                    alert_url = f"{config.ALERT_SERVICE_URL}/alerts/city/{city_id}?limit=3"
                    alert_response = make_service_request(alert_url, 'GET')
                    if not alert_response.get('error'):
                        alerts = alert_response.get('data', [])
                        if alerts:
                            context += "\nAlertes récentes:\n"
                            for alert in alerts:
                                context += f"- {alert['alert_type']} ({alert['severity']}): {alert['message']}\n"
                except Exception as e:
                    logger.warning(f"Could not get weather context: {e}")
            return context
        except Exception as e:
            logger.error(f"Error getting weather context: {e}")
            return ""
    def generate_response(self, user_message, context="", conversation_history=None):
        """Generate chatbot response using Groq API"""
        try:
            messages = [
                {"role": "system", "content": self.system_prompt}
            ]
            if context:
                messages.append({
                    "role": "system",
                    "content": f"Contexte météorologique actuel:\n{context}"
                })
            if conversation_history:
                for msg in conversation_history[-6:]:
                    messages.append({
                        "role": msg.get('role', 'user'),
                        "content": msg.get('content', '')
                    })
            messages.append({"role": "user", "content": user_message})
            response = self.groq_client.chat.completions.create(
                model=self.model,
                messages=messages,
                max_tokens=500,
                temperature=0.7
            )
            assistant_response = response.choices[0].message.content
            return assistant_response
        except Exception as e:
            logger.error(f"Error generating chatbot response: {e}")
            return "Désolé, je rencontre des difficultés techniques. Pouvez-vous réessayer votre question ? 🤖"
    def store_conversation(self, user_id, user_message, bot_response, city_id=None):
        """Store conversation in database for history"""
        try:
            conversation_query = """
            INSERT INTO chatbot_conversations
            (user_id, city_id, user_message, bot_response, created_at)
            VALUES (%s, %s, %s, %s, %s)
            """
            conversation_id = db.execute_insert(conversation_query, (
                user_id,
                city_id,
                user_message,
                bot_response,
                format_timestamp(get_current_timestamp())
            ))
            logger.info(f"Conversation stored with ID: {conversation_id}")
            return conversation_id
        except Exception as e:
            logger.debug(f"Could not store conversation (table may not exist): {e}")
            return None
    def get_conversation_history(self, user_id, limit=10):
        """Get conversation history for a user"""
        try:
            history_query = """
            SELECT user_message, bot_response, created_at
            FROM chatbot_conversations
            WHERE user_id = %s
            ORDER BY created_at DESC
            LIMIT %s
            """
            history = db.execute_query(history_query, (user_id, limit))
            formatted_history = []
            for msg in reversed(history):
                formatted_history.append({
                    "role": "user",
                    "content": msg['user_message']
                })
                formatted_history.append({
                    "role": "assistant",
                    "content": msg['bot_response']
                })
            return formatted_history
        except Exception as e:
            logger.debug(f"Could not get conversation history: {e}")
            return []
chatbot_service = ChatbotService()
@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return create_success_response({'status': 'healthy', 'service': 'chatbot-service'})
@app.route('/chat', methods=['POST'])
def chat():
    """Main chat endpoint"""
    try:
        data = request.get_json()
        user_message = data.get('message', '').strip()
        city_id = data.get('city_id')
        include_history = data.get('include_history', True)
        if not user_message:
            return create_error_response("Message is required", 400)
        user_id = None
        try:
            from flask_jwt_extended import verify_jwt_in_request
            verify_jwt_in_request(optional=True)
            user_id = get_jwt_identity()
        except:
            pass
        context = chatbot_service.get_weather_context(user_id, city_id)
        conversation_history = []
        if user_id and include_history:
            conversation_history = chatbot_service.get_conversation_history(user_id, limit=6)
        bot_response = chatbot_service.generate_response(
            user_message,
            context,
            conversation_history
        )
        if user_id:
            chatbot_service.store_conversation(user_id, user_message, bot_response, city_id)
        return create_success_response({
            'response': bot_response,
            'context_used': bool(context),
            'history_used': bool(conversation_history)
        }, "Response generated successfully")
    except Exception as e:
        logger.error(f"Error in chat endpoint: {e}")
        return create_error_response(str(e), 500)
@app.route('/chat/history', methods=['GET'])
@jwt_required()
def get_chat_history():
    """Get chat history for authenticated user"""
    try:
        user_id = get_jwt_identity()
        limit = request.args.get('limit', 20, type=int)
        history = chatbot_service.get_conversation_history(user_id, limit)
        return create_success_response(history, "Chat history retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting chat history: {e}")
        return create_error_response(str(e), 500)
@app.route('/chat/clear', methods=['DELETE'])
@jwt_required()
def clear_chat_history():
    """Clear chat history for authenticated user"""
    try:
        user_id = get_jwt_identity()
        delete_query = "DELETE FROM chatbot_conversations WHERE user_id = %s"
        rows_deleted = db.execute_query(delete_query, (user_id,))
        return create_success_response({
            'rows_deleted': len(rows_deleted) if rows_deleted else 0
        }, "Chat history cleared successfully")
    except Exception as e:
        logger.error(f"Error clearing chat history: {e}")
        return create_error_response(str(e), 500)
@app.route('/chat/suggestions', methods=['GET'])
def get_chat_suggestions():
    """Get suggested questions for the chatbot"""
    try:
        city_id = request.args.get('city_id', type=int)
        suggestions = [
            "Quel temps fait-il aujourd'hui ?",
            "Dois-je prendre un parapluie ?",
            "Comment m'habiller aujourd'hui ?",
            "Y a-t-il des alertes météo ?",
            "Quelle est la température ressentie ?",
            "À quelle heure se couche le soleil ?"
        ]
        if city_id:
            try:
                weather_url = f"{config.WEATHER_SERVICE_URL}/weather/current/{city_id}"
                weather_response = make_service_request(weather_url, 'GET')
                if not weather_response.get('error'):
                    weather_data = weather_response.get('data', {})
                    temp = weather_data.get('temperature', 0)
                    humidity = weather_data.get('humidity', 0)
                    wind_speed = weather_data.get('wind_speed', 0)
                    if temp > 30:
                        suggestions.append("Comment me protéger de la chaleur ?")
                    elif temp < 5:
                        suggestions.append("Comment me protéger du froid ?")
                    if humidity < 30:
                        suggestions.append("L'air est-il sec aujourd'hui ?")
                    elif humidity > 80:
                        suggestions.append("Pourquoi fait-il si humide ?")
                    if wind_speed > 25:
                        suggestions.append("Le vent est-il dangereux ?")
            except Exception as e:
                logger.warning(f"Could not get weather context for suggestions: {e}")
        return create_success_response(suggestions, "Chat suggestions retrieved successfully")
    except Exception as e:
        logger.error(f"Error getting chat suggestions: {e}")
        return create_error_response(str(e), 500)
if __name__ == '__main__':
    if not db.test_connection():
        logger.error("Failed to connect to database. Exiting...")
        exit(1)
    try:
        test_response = chatbot_service.generate_response("Test de connexion")
        logger.info("Groq API connection test successful")
    except Exception as e:
        logger.warning(f"Groq API connection test failed: {e}")
    logger.info(f"Starting Chatbot Service on port {config.CHATBOT_SERVICE_PORT}")
    app.run(host='0.0.0.0', port=config.CHATBOT_SERVICE_PORT, debug=config.FLASK_DEBUG)

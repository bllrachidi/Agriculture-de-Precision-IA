import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
import time
import logging
import threading
from datetime import datetime, timedelta
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from shared.config import config
from shared.database import db
from shared.utils import make_service_request, get_current_timestamp
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)
class WeatherAlertAgent:
    def __init__(self):
        self.scheduler = BackgroundScheduler()
        self.is_running = False
        self.theme = config.ALERT_THEME
        self.check_interval = config.AGENT_TIME_REPETITION
        self.weather_service_url = config.WEATHER_SERVICE_URL
        self.alert_service_url = config.ALERT_SERVICE_URL
        self.user_service_url = config.USER_SERVICE_URL
        logger.info(f"Alert Agent initialized with theme: {self.theme}")
        logger.info(f"Check interval: {self.check_interval} seconds")
    def start(self):
        """Start the alert agent"""
        if self.is_running:
            logger.warning("Alert agent is already running")
            return
        try:
            self.scheduler.add_job(
                func=self.check_all_cities,
                trigger=IntervalTrigger(seconds=self.check_interval),
                id='weather_alert_check',
                name='Weather Alert Check',
                replace_existing=True
            )
            self.scheduler.start()
            self.is_running = True
            logger.info(f"Alert agent started successfully. Running every {self.check_interval} seconds")
            self.check_all_cities()
        except Exception as e:
            logger.error(f"Failed to start alert agent: {e}")
            raise
    def stop(self):
        """Stop the alert agent"""
        if not self.is_running:
            logger.warning("Alert agent is not running")
            return
        try:
            self.scheduler.shutdown()
            self.is_running = False
            logger.info("Alert agent stopped successfully")
        except Exception as e:
            logger.error(f"Error stopping alert agent: {e}")
    def check_all_cities(self):
        """Check weather conditions for users with alerts enabled"""
        try:
            logger.info("Starting weather check for users with alerts enabled...")
            users_query = """
            SELECT u.id as user_id, u.name as user_name, u.email,
                   c.id as city_id, c.name as city_name, c.country, c.lat, c.lon
            FROM users u
            JOIN cities c ON u.favorite_city_id = c.id
            WHERE u.weather_alerts_enabled = TRUE
            AND u.favorite_city_id IS NOT NULL
            """
            users_with_cities = db.execute_query(users_query)
            if not users_with_cities:
                logger.info("No users with alerts enabled found")
                return
            logger.info(f"Checking weather for {len(users_with_cities)} users with alerts enabled")
            total_alerts = 0
            checked_cities = set()
            for user_data in users_with_cities:
                try:
                    city_id = user_data['city_id']
                    if city_id not in checked_cities:
                        alerts_count = self.check_user_city_weather(user_data)
                        total_alerts += alerts_count
                        checked_cities.add(city_id)
                        time.sleep(1)
                    else:
                        logger.debug(f"Skipping duplicate check for city {user_data['city_name']}")
                except Exception as e:
                    logger.error(f"Error checking weather for user {user_data['user_name']}: {e}")
                    continue
            self.generate_status_report(len(users_with_cities), len(checked_cities), total_alerts)
            logger.info(f"Weather check completed. Checked {len(checked_cities)} cities for {len(users_with_cities)} users. Generated {total_alerts} alerts")
        except Exception as e:
            logger.error(f"Error in check_all_cities: {e}")
    def check_user_city_weather(self, user_data):
        """Check weather for a specific user's city"""
        try:
            city_name = user_data['city_name']
            city_id = user_data['city_id']
            user_name = user_data['user_name']
            weather_url = f"{self.weather_service_url}/weather/coordinates"
            params = {
                'lat': user_data['lat'],
                'lon': user_data['lon']
            }
            response = make_service_request(
                f"{weather_url}?lat={params['lat']}&lon={params['lon']}",
                'GET'
            )
            if response.get('error'):
                logger.warning(f"Weather service error for {city_name} (user: {user_name}): {response.get('message')}")
                return 0
            weather_data = response.get('data', {})
            alert_url = f"{self.alert_service_url}/alerts/city/{city_id}"
            alert_response = make_service_request(alert_url, 'GET')
            recent_alerts = alert_response.get('data', []) if not alert_response.get('error') else []
            recent_count = 0
            cutoff_time = datetime.now() - timedelta(seconds=self.check_interval)
            for alert in recent_alerts:
                alert_time = datetime.fromisoformat(alert['triggered_at'].replace('Z', '+00:00'))
                if alert_time > cutoff_time:
                    recent_count += 1
            if recent_count > 0:
                logger.info(f"City {city_name} (user: {user_name}): {recent_count} new alerts generated")
            return recent_count
        except Exception as e:
            logger.error(f"Error checking weather for user {user_data['user_name']}: {e}")
            return 0
    def generate_status_report(self, users_checked, cities_checked, total_alerts):
        """Generate and log status report"""
        try:
            alert_url = f"{self.alert_service_url}/alerts/summary"
            summary_response = make_service_request(alert_url, 'GET')
            if not summary_response.get('error'):
                summary_data = summary_response.get('data', {})
                total_24h = summary_data.get('total_alerts_24h', 0)
                by_severity = summary_data.get('by_severity', [])
                report = f"""
🌤️ WEATHER MONITORING REPORT - {self.theme.upper()}
═══════════════════════════════════════════════════
📅 Time: {get_current_timestamp().strftime('%Y-%m-%d %H:%M:%S')}
👥 Users with Alerts Enabled: {users_checked}
🏙️ Cities Checked: {cities_checked}
🚨 New Alerts: {total_alerts}
📊 Total Alerts (24h): {total_24h}
📈 Alerts by Severity:"""
                for severity_data in by_severity:
                    severity = severity_data['severity']
                    count = severity_data['count']
                    emoji = {
                        'Critique': '🚨',
                        'Élevé': '🔥',
                        'Moyen': '⚠️',
                        'Bas': '📢'
                    }.get(severity, '📢')
                    report += f"\n{emoji} {severity}: {count}"
                report += f"\n\n🔄 Next check in: {self.check_interval} seconds"
                report += "\n═══════════════════════════════════════════════════"
                logger.info(report)
                self.store_status_report(cities_checked, total_alerts, total_24h)
            else:
                logger.warning("Could not retrieve alert summary for status report")
        except Exception as e:
            logger.error(f"Error generating status report: {e}")
    def store_status_report(self, cities_checked, new_alerts, total_alerts_24h):
        """Store status report in database for historical tracking"""
        try:
            report_query = """
            INSERT INTO agent_status_log (theme, cities_checked, new_alerts, total_alerts_24h, check_time)
            VALUES (%s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
            cities_checked = VALUES(cities_checked),
            new_alerts = VALUES(new_alerts),
            total_alerts_24h = VALUES(total_alerts_24h),
            check_time = VALUES(check_time)
            """
            logger.debug(f"Status report: Theme={self.theme}, Cities={cities_checked}, "
                        f"NewAlerts={new_alerts}, Total24h={total_alerts_24h}")
        except Exception as e:
            logger.debug(f"Could not store status report (table may not exist): {e}")
    def get_status(self):
        """Get current agent status"""
        return {
            'running': self.is_running,
            'theme': self.theme,
            'check_interval': self.check_interval,
            'next_run': self.scheduler.get_jobs()[0].next_run_time.isoformat() if self.scheduler.get_jobs() else None
        }
def main():
    """Main function to run the alert agent"""
    logger.info("Starting Weather Alert Agent...")
    if not db.test_connection():
        logger.error("Failed to connect to database. Exiting...")
        return
    agent = WeatherAlertAgent()
    try:
        agent.start()
        logger.info("Alert agent is running. Press Ctrl+C to stop.")
        while True:
            time.sleep(10)
            if not agent.is_running:
                break
    except KeyboardInterrupt:
        logger.info("Received interrupt signal. Stopping agent...")
        agent.stop()
    except Exception as e:
        logger.error(f"Unexpected error: {e}")
        agent.stop()
    logger.info("Weather Alert Agent stopped.")
if __name__ == '__main__':
    main()

import pymysql
from contextlib import contextmanager
from .config import config
import logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
class DatabaseManager:
    def __init__(self):
        self.connection_params = {
            'host': config.DB_HOST,
            'port': config.DB_PORT,
            'user': config.DB_USER,
            'database': config.DB_NAME,
            'charset': 'utf8mb4',
            'autocommit': True
        }
        if config.DB_PASSWORD:
            self.connection_params['password'] = config.DB_PASSWORD
    @contextmanager
    def get_connection(self):
        """Context manager for database connections"""
        connection = None
        try:
            connection = pymysql.connect(**self.connection_params)
            logger.info("Database connection established")
            yield connection
        except Exception as e:
            logger.error(f"Database connection error: {e}")
            if connection:
                connection.rollback()
            raise
        finally:
            if connection:
                connection.close()
                logger.info("Database connection closed")
    @contextmanager
    def get_cursor(self):
        """Context manager for database cursor"""
        with self.get_connection() as connection:
            cursor = connection.cursor(pymysql.cursors.DictCursor)
            try:
                yield cursor
            except Exception as e:
                connection.rollback()
                logger.error(f"Database operation error: {e}")
                raise
            finally:
                cursor.close()
    def execute_query(self, query, params=None):
        """Execute a SELECT query and return results"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params or ())
            return cursor.fetchall()
    def execute_single(self, query, params=None):
        """Execute a SELECT query and return single result"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params or ())
            return cursor.fetchone()
    def execute_insert(self, query, params=None):
        """Execute an INSERT query and return last insert ID"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params or ())
            return cursor.lastrowid
    def execute_update(self, query, params=None):
        """Execute an UPDATE/DELETE query and return affected rows"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params or ())
            return cursor.rowcount
    def test_connection(self):
        """Test database connection"""
        try:
            with self.get_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("SELECT 1")
                    result = cursor.fetchone()
                    logger.info("Database connection test successful")
                    return True
        except Exception as e:
            logger.error(f"Database connection test failed: {e}")
            return False
db = DatabaseManager()

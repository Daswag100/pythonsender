"""
Configuration management for Email Campaign Sender
Loads settings from .env file
"""
import os
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables from .env file
load_dotenv()

# SendGrid Configuration
SENDGRID_API_KEY = os.getenv('SENDGRID_API_KEY')
FROM_EMAIL = os.getenv('FROM_EMAIL')
FROM_NAME = os.getenv('FROM_NAME', 'Email Campaign Sender')

# Email Settings
DAILY_LIMIT = int(os.getenv('DAILY_LIMIT', '100'))
DELAY_BETWEEN_EMAILS = int(os.getenv('DELAY_BETWEEN_EMAILS', '2'))

# URLs
UNSUBSCRIBE_URL = os.getenv('UNSUBSCRIBE_URL', 'https://yourwebsite.com/unsubscribe')

# Tracking
ENABLE_OPEN_TRACKING = os.getenv('ENABLE_OPEN_TRACKING', 'true').lower() == 'true'
ENABLE_CLICK_TRACKING = os.getenv('ENABLE_CLICK_TRACKING', 'true').lower() == 'true'

# Paths
BASE_DIR = Path(__file__).resolve().parent
TEMPLATES_DIR = BASE_DIR / 'templates'
DATA_DIR = BASE_DIR / 'data'
LOGS_DIR = BASE_DIR / 'logs'

# Default file paths
DEFAULT_CONTACTS_FILE = DATA_DIR / 'contacts.csv'
DEFAULT_TEMPLATE_FILE = TEMPLATES_DIR / 'email_template.html'
SENT_LOG_FILE = LOGS_DIR / 'sent_log.csv'

# Email validation
import re
EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$')

# Retry settings
MAX_RETRIES = 3
RETRY_BACKOFF_BASE = 2  # Exponential backoff: 2^retry seconds

def validate_config():
    """Validate required configuration settings"""
    errors = []

    if not SENDGRID_API_KEY:
        errors.append("SENDGRID_API_KEY is not set in .env file")

    if not FROM_EMAIL:
        errors.append("FROM_EMAIL is not set in .env file")
    elif not EMAIL_REGEX.match(FROM_EMAIL):
        errors.append(f"FROM_EMAIL is not a valid email address: {FROM_EMAIL}")

    if errors:
        raise ValueError(f"Configuration errors:\n" + "\n".join(f"  - {err}" for err in errors))

    return True

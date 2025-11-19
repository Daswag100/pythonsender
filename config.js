/**
 * Configuration module for email campaign sender
 * Loads and validates environment variables
 */

require('dotenv').config();

/**
 * Validates that required environment variables are set
 * @throws {Error} If required variables are missing
 */
function validateConfig() {
  const required = ['RESEND_API_KEY', 'FROM_EMAIL'];
  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}\nPlease check your .env file.`);
  }
}

// Validate configuration on load
validateConfig();

const config = {
  // Resend API Configuration
  resend: {
    apiKey: process.env.RESEND_API_KEY,
  },

  // Email Configuration
  email: {
    fromEmail: process.env.FROM_EMAIL,
    fromName: process.env.FROM_NAME || 'Email Campaign',
    enableTracking: process.env.ENABLE_TRACKING === 'true',
  },

  // Sending Limits
  limits: {
    dailyLimit: parseInt(process.env.DAILY_LIMIT) || 100,
    delayBetweenEmails: parseInt(process.env.DELAY_BETWEEN_EMAILS) || 2000,
  },

  // URLs
  urls: {
    unsubscribe: process.env.UNSUBSCRIBE_URL || 'mailto:unsubscribe@example.com?subject=Unsubscribe',
  },

  // Retry Configuration
  retry: {
    maxAttempts: 3,
    backoffMultiplier: 2, // 2s, 4s, 8s
    initialDelay: 2000,
  },

  // File Paths
  paths: {
    defaultContacts: 'data/contacts.csv',
    defaultTemplate: 'templates/realestate.html',
    logFile: 'logs/sent_log.csv',
    checkpointFile: 'logs/checkpoint.json',
  },
};

module.exports = config;

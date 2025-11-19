/**
 * Logging module for tracking email campaign sends
 * Handles CSV logging of all email operations
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const csvParser = require('csv-parser');
const config = require('./config');

class Logger {
  constructor(logFilePath = config.paths.logFile) {
    this.logFilePath = logFilePath;
    this.initialized = false;
  }

  /**
   * Initialize the log file with headers if it doesn't exist
   */
  async initialize() {
    const logDir = path.dirname(this.logFilePath);

    // Create logs directory if it doesn't exist
    if (!fsSync.existsSync(logDir)) {
      await fs.mkdir(logDir, { recursive: true });
    }

    // Create log file with headers if it doesn't exist
    if (!fsSync.existsSync(this.logFilePath)) {
      const csvWriter = createCsvWriter({
        path: this.logFilePath,
        header: [
          { id: 'timestamp', title: 'timestamp' },
          { id: 'recipient_email', title: 'recipient_email' },
          { id: 'company_name', title: 'company_name' },
          { id: 'status', title: 'status' },
          { id: 'resend_message_id', title: 'resend_message_id' },
          { id: 'error_message', title: 'error_message' },
          { id: 'retry_count', title: 'retry_count' },
          { id: 'campaign_id', title: 'campaign_id' },
          { id: 'template_used', title: 'template_used' },
        ],
      });
      await csvWriter.writeRecords([]);
    }

    this.initialized = true;
  }

  /**
   * Log an email send operation
   * @param {Object} data - Log entry data
   * @param {string} data.recipient_email - Recipient email address
   * @param {string} data.company_name - Company name
   * @param {string} data.status - Status: 'success', 'failed', 'skipped'
   * @param {string} [data.resend_message_id] - Resend message ID
   * @param {string} [data.error_message] - Error message if failed
   * @param {number} [data.retry_count] - Number of retries
   * @param {string} [data.campaign_id] - Campaign identifier
   * @param {string} [data.template_used] - Template filename
   */
  async log(data) {
    if (!this.initialized) {
      await this.initialize();
    }

    const csvWriter = createCsvWriter({
      path: this.logFilePath,
      header: [
        { id: 'timestamp', title: 'timestamp' },
        { id: 'recipient_email', title: 'recipient_email' },
        { id: 'company_name', title: 'company_name' },
        { id: 'status', title: 'status' },
        { id: 'resend_message_id', title: 'resend_message_id' },
        { id: 'error_message', title: 'error_message' },
        { id: 'retry_count', title: 'retry_count' },
        { id: 'campaign_id', title: 'campaign_id' },
        { id: 'template_used', title: 'template_used' },
      ],
      append: true,
    });

    const logEntry = {
      timestamp: new Date().toISOString(),
      recipient_email: data.recipient_email || '',
      company_name: data.company_name || '',
      status: data.status || 'unknown',
      resend_message_id: data.resend_message_id || '',
      error_message: data.error_message || '',
      retry_count: data.retry_count || 0,
      campaign_id: data.campaign_id || '',
      template_used: data.template_used || '',
    };

    await csvWriter.writeRecords([logEntry]);
  }

  /**
   * Check if an email was already sent today
   * @param {string} email - Email address to check
   * @returns {Promise<boolean>} True if email was sent today
   */
  async wasSentToday(email) {
    if (!fsSync.existsSync(this.logFilePath)) {
      return false;
    }

    const today = new Date().toISOString().split('T')[0];
    const records = await this.readLogs();

    return records.some((record) => {
      if (!record.timestamp) return false;
      const recordDate = record.timestamp.split('T')[0];
      return record.recipient_email === email && recordDate === today && record.status === 'success';
    });
  }

  /**
   * Get count of emails sent today
   * @returns {Promise<number>} Number of successful sends today
   */
  async getTodaysSendCount() {
    if (!fsSync.existsSync(this.logFilePath)) {
      return 0;
    }

    const today = new Date().toISOString().split('T')[0];
    const records = await this.readLogs();

    return records.filter((record) => {
      if (!record.timestamp) return false;
      const recordDate = record.timestamp.split('T')[0];
      return recordDate === today && record.status === 'success';
    }).length;
  }

  /**
   * Read all log records
   * @returns {Promise<Array>} Array of log records
   */
  async readLogs() {
    return new Promise((resolve, reject) => {
      const records = [];
      fsSync
        .createReadStream(this.logFilePath)
        .pipe(csvParser())
        .on('data', (data) => records.push(data))
        .on('end', () => resolve(records))
        .on('error', reject);
    });
  }

  /**
   * Get campaign statistics
   * @param {string} campaignId - Campaign ID to get stats for
   * @returns {Promise<Object>} Statistics object
   */
  async getCampaignStats(campaignId) {
    const records = await this.readLogs();
    const campaignRecords = campaignId ? records.filter((r) => r.campaign_id === campaignId) : records;

    return {
      total: campaignRecords.length,
      successful: campaignRecords.filter((r) => r.status === 'success').length,
      failed: campaignRecords.filter((r) => r.status === 'failed').length,
      skipped: campaignRecords.filter((r) => r.status === 'skipped').length,
    };
  }
}

module.exports = Logger;

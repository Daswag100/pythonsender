/**
 * Email Sender module using Resend API
 * Handles email sending with retry logic and rate limiting
 */

const { Resend } = require('resend');
const fs = require('fs').promises;
const Handlebars = require('handlebars');
const config = require('./config');

class EmailSender {
  constructor() {
    this.resend = new Resend(config.resend.apiKey);
    this.templateCache = new Map();
  }

  /**
   * Load and compile an HTML template
   * @param {string} templatePath - Path to HTML template file
   * @returns {Promise<Function>} Compiled Handlebars template
   */
  async loadTemplate(templatePath) {
    // Check cache first
    if (this.templateCache.has(templatePath)) {
      return this.templateCache.get(templatePath);
    }

    try {
      const templateSource = await fs.readFile(templatePath, 'utf-8');
      const template = Handlebars.compile(templateSource);
      this.templateCache.set(templatePath, template);
      return template;
    } catch (error) {
      throw new Error(`Failed to load template ${templatePath}: ${error.message}`);
    }
  }

  /**
   * Render template with contact data
   * @param {Function} template - Compiled Handlebars template
   * @param {Object} contact - Contact data object
   * @returns {string} Rendered HTML
   */
  renderTemplate(template, contact) {
    const data = {
      ...contact,
      unsubscribeUrl: config.urls.unsubscribe,
      currentDate: contact.currentDate || new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    };

    return template(data);
  }

  /**
   * Extract subject from HTML template
   * @param {string} templatePath - Path to template file
   * @returns {Promise<string>} Email subject
   */
  async extractSubject(templatePath) {
    const templateSource = await fs.readFile(templatePath, 'utf-8');

    // Try to find subject in HTML comment: <!-- SUBJECT: Your subject here -->
    const subjectMatch = templateSource.match(/<!--\s*SUBJECT:\s*(.+?)\s*-->/i);
    if (subjectMatch) {
      return subjectMatch[1];
    }

    // Fallback: look for <title> tag
    const titleMatch = templateSource.match(/<title>(.+?)<\/title>/i);
    if (titleMatch) {
      return titleMatch[1];
    }

    return 'Important Message';
  }

  /**
   * Send email with retry logic
   * @param {Object} params - Email parameters
   * @param {string} params.to - Recipient email
   * @param {string} params.subject - Email subject
   * @param {string} params.html - HTML content
   * @param {number} [retryCount=0] - Current retry attempt
   * @returns {Promise<Object>} Resend API response
   */
  async sendEmail({ to, subject, html }, retryCount = 0) {
    try {
      const result = await this.resend.emails.send({
        from: `${config.email.fromName} <${config.email.fromEmail}>`,
        to: [to],
        subject,
        html,
      });

      return {
        success: true,
        messageId: result.data?.id || result.id,
        retryCount,
      };
    } catch (error) {
      // Handle rate limiting (429 errors)
      if (error.statusCode === 429 && retryCount < config.retry.maxAttempts) {
        const delay = config.retry.initialDelay * Math.pow(config.retry.backoffMultiplier, retryCount);
        console.warn(`Rate limited. Waiting ${delay}ms before retry ${retryCount + 1}...`);
        await this.sleep(delay);
        return this.sendEmail({ to, subject, html }, retryCount + 1);
      }

      // Handle other errors with retry
      if (retryCount < config.retry.maxAttempts) {
        const delay = config.retry.initialDelay * Math.pow(config.retry.backoffMultiplier, retryCount);
        console.warn(`Send failed. Retrying in ${delay}ms... (attempt ${retryCount + 1}/${config.retry.maxAttempts})`);
        await this.sleep(delay);
        return this.sendEmail({ to, subject, html }, retryCount + 1);
      }

      // Max retries exceeded
      return {
        success: false,
        error: error.message || 'Unknown error',
        retryCount,
      };
    }
  }

  /**
   * Send email to a contact using a template
   * @param {Object} contact - Contact object with email and data
   * @param {string} templatePath - Path to HTML template
   * @returns {Promise<Object>} Send result
   */
  async sendToContact(contact, templatePath) {
    try {
      // Load and compile template
      const template = await this.loadTemplate(templatePath);

      // Extract subject and compile it with contact data
      const subjectTemplate = await this.extractSubject(templatePath);
      const compiledSubject = Handlebars.compile(subjectTemplate);
      const subject = compiledSubject(contact);

      // Render HTML
      const html = this.renderTemplate(template, contact);

      // Send email
      return await this.sendEmail({
        to: contact.email,
        subject,
        html,
      });
    } catch (error) {
      return {
        success: false,
        error: error.message,
        retryCount: 0,
      };
    }
  }

  /**
   * Validate template syntax
   * @param {string} templatePath - Path to template file
   * @returns {Promise<Object>} Validation result
   */
  async validateTemplate(templatePath) {
    try {
      await this.loadTemplate(templatePath);
      const subject = await this.extractSubject(templatePath);

      return {
        valid: true,
        subject,
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message,
      };
    }
  }

  /**
   * Sleep for specified milliseconds
   * @param {number} ms - Milliseconds to sleep
   * @returns {Promise<void>}
   */
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Preview rendered email
   * @param {Object} contact - Contact object
   * @param {string} templatePath - Path to template
   * @returns {Promise<Object>} Preview object with subject and html
   */
  async preview(contact, templatePath) {
    const template = await this.loadTemplate(templatePath);
    const subjectTemplate = await this.extractSubject(templatePath);
    const compiledSubject = Handlebars.compile(subjectTemplate);

    return {
      subject: compiledSubject(contact),
      html: this.renderTemplate(template, contact),
      to: contact.email,
      from: `${config.email.fromName} <${config.email.fromEmail}>`,
    };
  }
}

module.exports = EmailSender;

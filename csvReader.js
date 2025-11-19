/**
 * CSV Reader module for parsing contact lists
 * Handles CSV files with flexible column mapping
 */

const fs = require('fs');
const csvParser = require('csv-parser');
const validator = require('validator');

/**
 * Extract first name from business name
 * @param {string} businessName - Business name
 * @returns {string} First name or 'there' as fallback
 */
function extractFirstName(businessName) {
  if (!businessName || typeof businessName !== 'string') {
    return 'there';
  }

  // Remove common business suffixes
  const cleaned = businessName
    .replace(/\b(LLC|Inc|Ltd|Corp|Corporation|Company|Co)\b\.?/gi, '')
    .trim();

  // Get first word
  const words = cleaned.split(/\s+/);
  const firstName = words[0];

  // Return first word if it looks like a name (not all caps, reasonable length)
  if (firstName && firstName.length >= 2 && firstName.length <= 20) {
    // Capitalize properly
    return firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase();
  }

  return 'there';
}

/**
 * Map CSV row to contact object with standardized fields
 * @param {Object} row - Raw CSV row
 * @returns {Object} Mapped contact object
 */
function mapContact(row) {
  // Handle various column name formats (case-insensitive)
  const getField = (row, possibleNames) => {
    for (const name of possibleNames) {
      if (row[name] !== undefined) return row[name];
    }
    return '';
  };

  const businessName = getField(row, ['Business Name', 'business_name', 'Company', 'company', 'Name', 'name']);
  const email = getField(row, ['Email', 'email', 'EMAIL', 'E-mail', 'e-mail']);
  const phone = getField(row, ['Phone Number', 'phone_number', 'Phone', 'phone', 'Tel', 'tel']);
  const address = getField(row, ['Address', 'address', 'Street Address', 'street_address']);
  const website = getField(row, ['Website', 'website', 'URL', 'url', 'Web', 'web']);
  const location = getField(row, ['Location', 'location', 'City', 'city', 'Town', 'town']);
  const businessType = getField(row, ['Business Type', 'business_type', 'Type', 'type', 'Trade', 'trade', 'Category', 'category']);
  const rating = getField(row, ['Rating', 'rating', 'Stars', 'stars']);
  const reviews = getField(row, ['Reviews', 'reviews', 'Review Count', 'review_count']);
  const googleMapsLink = getField(row, ['Google Maps Link', 'google_maps_link', 'Maps Link', 'maps_link']);

  return {
    company: businessName || 'Valued Business',
    email: email.trim(),
    firstName: extractFirstName(businessName),
    phone: phone || '',
    address: address || '',
    website: website || '',
    city: location || '',
    trade: businessType || '',
    rating: rating || '',
    reviews: reviews || '',
    googleMapsLink: googleMapsLink || '',
    currentDate: new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
  };
}

/**
 * Validate email address
 * @param {string} email - Email to validate
 * @returns {boolean} True if valid
 */
function isValidEmail(email) {
  if (!email || email === 'N/A' || email.toLowerCase() === 'n/a') {
    return false;
  }
  return validator.isEmail(email);
}

/**
 * Read and parse CSV file
 * @param {string} filePath - Path to CSV file
 * @returns {Promise<Array>} Array of contact objects
 */
async function readContacts(filePath) {
  return new Promise((resolve, reject) => {
    const contacts = [];
    const errors = [];

    fs.createReadStream(filePath)
      .pipe(csvParser())
      .on('data', (row) => {
        try {
          const contact = mapContact(row);
          contacts.push(contact);
        } catch (error) {
          errors.push({ row, error: error.message });
        }
      })
      .on('end', () => {
        if (errors.length > 0) {
          console.warn(`Warning: ${errors.length} rows had parsing errors`);
        }
        resolve(contacts);
      })
      .on('error', reject);
  });
}

/**
 * Filter contacts to only valid emails
 * @param {Array} contacts - Array of contact objects
 * @returns {Object} Object with valid and invalid contacts
 */
function filterValidContacts(contacts) {
  const valid = [];
  const invalid = [];

  contacts.forEach((contact) => {
    if (isValidEmail(contact.email)) {
      valid.push(contact);
    } else {
      invalid.push({
        ...contact,
        reason: !contact.email || contact.email === 'N/A' ? 'No email provided' : 'Invalid email format',
      });
    }
  });

  return { valid, invalid };
}

/**
 * Remove duplicate emails from contacts
 * @param {Array} contacts - Array of contact objects
 * @returns {Object} Object with unique and duplicate contacts
 */
function removeDuplicates(contacts) {
  const seen = new Set();
  const unique = [];
  const duplicates = [];

  contacts.forEach((contact) => {
    const emailLower = contact.email.toLowerCase();
    if (!seen.has(emailLower)) {
      seen.add(emailLower);
      unique.push(contact);
    } else {
      duplicates.push(contact);
    }
  });

  return { unique, duplicates };
}

module.exports = {
  readContacts,
  mapContact,
  isValidEmail,
  filterValidContacts,
  removeDuplicates,
  extractFirstName,
};

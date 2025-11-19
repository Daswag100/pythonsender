# Professional Bulk Email Campaign Sender

A production-ready bulk email campaign sender built with Node.js and Resend API. Perfect for sending personalized emails to real estate companies, contractors, and other business prospects.

## Features

- ✉️ **Bulk Email Sending** - Send personalized emails to thousands of contacts
- 🎨 **HTML Templates** - Beautiful, mobile-responsive email templates with Handlebars
- 📊 **Comprehensive Logging** - Track opens, clicks, bounces, and all send operations
- 🛡️ **Rate Limiting** - Configurable delays and daily limits to protect your sender reputation
- 🔄 **Retry Logic** - Automatic retry with exponential backoff (3 attempts)
- 📈 **Progress Tracking** - Real-time progress bar and detailed reporting
- 🧪 **Test Mode** - Test emails before going live
- 🔍 **Preview Mode** - Preview rendered emails without sending
- ♻️ **Auto-Checkpoint** - Resume from where you left off if interrupted
- 🎯 **CSV Flexibility** - Works with various CSV formats and column names
- 🚫 **Duplicate Detection** - Prevents sending to the same email twice

## Prerequisites

- **Node.js** 18+
- **Resend Account** - [Sign up for free](https://resend.com)

## Installation

1. **Clone or download this repository**

```bash
cd email-campaign-sender
```

2. **Install dependencies**

```bash
npm install
```

3. **Configure environment variables**

```bash
cp .env.example .env
```

Edit `.env` and add your Resend API key:

```env
RESEND_API_KEY=re_GDwYgXTX_9PxXY6AGFECwFHETCxbdiPXt
FROM_EMAIL=onboarding@resend.dev
FROM_NAME=Real Estate Opportunities
DAILY_LIMIT=100
DELAY_BETWEEN_EMAILS=2000
```

4. **Prepare your contacts CSV**

Place your CSV file in the `data/` folder. See [CSV Format](#csv-format) below.

## Quick Start

### Test the Setup

Send a test email to yourself:

```bash
node index.js --mode test --limit 1
```

This sends ONE test email to your `FROM_EMAIL` address to verify everything works.

### Preview Without Sending

Preview what your emails will look like:

```bash
node index.js --preview --dry-run --contacts data/contacts.csv
```

### Send Live Campaign

Send to real recipients:

```bash
node index.js --mode live --contacts data/contacts.csv --template templates/realestate.html --limit 50
```

## CSV Format

Your CSV file should have these columns (case-insensitive):

| Column | Required | Maps To | Description |
|--------|----------|---------|-------------|
| Business Name | ✓ | `{{company}}`, `{{firstName}}` | Company name and extracts first name |
| Email | ✓ | Recipient address | Email address |
| Phone Number | | `{{phone}}` | Phone number |
| Address | | `{{address}}` | Street address |
| Location | | `{{city}}` | City/town |
| Website | | `{{website}}` | Website URL |
| Business Type | | `{{trade}}` | Type of business |
| Rating | | `{{rating}}` | Business rating |
| Reviews | | `{{reviews}}` | Number of reviews |

**Example CSV:**

```csv
Business Name,Email,Phone Number,Address,Location,Website,Business Type
Dallas Realty Group,contact@dallasrealty.com,(214) 555-0123,123 Main St,Dallas,https://dallasrealty.com,Real Estate
Austin Properties,info@austinprop.com,(512) 555-0456,456 Oak Ave,Austin,https://austinprop.com,Real Estate
```

### Flexible Column Names

The script automatically recognizes variations:
- `Business Name`, `business_name`, `Company`, `company`, `Name`
- `Email`, `email`, `EMAIL`, `E-mail`
- `Location`, `location`, `City`, `city`

## Templates

Three professional templates are included:

### 1. Real Estate Template

```bash
node index.js --mode live --template templates/realestate.html --contacts data/realestate.csv
```

**Subject:** `{{firstName}}, Exclusive Real Estate Investment Opportunities in {{city}}`

### 2. Plumbers Template

```bash
node index.js --mode live --template templates/plumbers.html --contacts data/plumbers.csv --from-name "Plumbing Project Leads"
```

**Subject:** `New Plumbing Project Opportunities in {{city}}`

**Note:** To change FROM_NAME for plumbers, update your `.env`:

```env
FROM_NAME=Plumbing Project Leads
```

### 3. Solar Template

```bash
node index.js --mode live --template templates/solar.html --contacts data/solar.csv
```

**Subject:** `Solar Installation Opportunities in {{city}}`

## Template Variables

All templates support these Handlebars variables:

- `{{firstName}}` - Extracted from Business Name (e.g., "Dallas" from "Dallas Realty Group")
- `{{company}}` - Business Name
- `{{email}}` - Email address
- `{{phone}}` - Phone number
- `{{address}}` - Address
- `{{website}}` - Website URL
- `{{city}}` - Location/City
- `{{trade}}` - Business Type
- `{{currentDate}}` - Current date (e.g., "November 19, 2025")
- `{{unsubscribeUrl}}` - Unsubscribe link

## CLI Options

```bash
node index.js [options]
```

| Option | Description | Default |
|--------|-------------|---------|
| `--mode <mode>` | Mode: "test" or "live" | `test` |
| `--limit <number>` | Maximum emails to send | `100` |
| `--delay <ms>` | Delay between emails (ms) | `2000` |
| `--campaign <id>` | Campaign identifier for tracking | - |
| `--contacts <path>` | Path to CSV file | `data/contacts.csv` |
| `--template <path>` | Path to HTML template | `templates/realestate.html` |
| `--dry-run` | Preview only, don't send | `false` |
| `--preview` | Show rendered HTML for first contact | `false` |

## Usage Examples

### Real Estate Campaign

```bash
# Test first
node index.js --mode test --template templates/realestate.html

# Preview
node index.js --preview --dry-run --contacts data/dallas_realty.csv

# Send to 50 contacts
node index.js --mode live \
  --contacts data/dallas_realty.csv \
  --template templates/realestate.html \
  --limit 50 \
  --delay 3000 \
  --campaign "dallas_realty_nov2025"
```

### Plumbers Campaign

```bash
# Update .env first:
# FROM_NAME=Plumbing Project Leads

node index.js --mode live \
  --contacts data/plumbers.csv \
  --template templates/plumbers.html \
  --limit 100 \
  --campaign "plumbers_nov2025"
```

### Solar Campaign

```bash
# Update .env first:
# FROM_NAME=Solar Installation Opportunities

node index.js --mode live \
  --contacts data/solar_companies.csv \
  --template templates/solar.html \
  --limit 75 \
  --campaign "solar_nov2025"
```

### Advanced: Multiple Industries

For different industries, you can:

1. **Option A:** Update `FROM_NAME` in `.env` for each campaign
2. **Option B:** Create separate `.env` files and load them:

```bash
# Create .env.plumbers, .env.solar, etc.
# Then run with:
cp .env.plumbers .env
node index.js --mode live --contacts data/plumbers.csv --template templates/plumbers.html
```

## Logging & Tracking

All email operations are logged to `logs/sent_log.csv`:

```csv
timestamp,recipient_email,company_name,status,resend_message_id,error_message,retry_count,campaign_id,template_used
2025-11-19T10:30:45.123Z,contact@example.com,Example Co,success,abc123def,,,dallas_realty_nov2025,realestate.html
```

**Status values:**
- `success` - Email sent successfully
- `failed` - Failed after retries
- `skipped` - Invalid email or already sent today

## Safety Features

### 1. Test Mode
Only sends to your `FROM_EMAIL` address:

```bash
node index.js --mode test --limit 1
```

### 2. Daily Limit
Prevents exceeding your configured daily limit:

```env
DAILY_LIMIT=100
```

### 3. Duplicate Prevention
- Automatically skips duplicate emails in the same CSV
- Checks logs to prevent sending to same email twice in one day

### 4. Confirmation Prompt
Live mode asks for confirmation:

```
Ready to send 50 emails in LIVE mode? (yes/no):
```

### 5. Graceful Shutdown
Press `Ctrl+C` to stop safely. Progress is saved and can be resumed.

### 6. Auto-Checkpoint
Progress is saved every 10 emails. Resume with:

```bash
node index.js --mode live --campaign "same_campaign_id"
```

## Error Handling

The system handles errors gracefully:

- **Invalid emails** - Skipped and logged
- **Rate limiting (429)** - Automatic retry with backoff
- **Network errors** - Retry up to 3 times (2s, 4s, 8s delays)
- **Template errors** - Validated before sending
- **Missing CSV** - Clear error message

## Customizing Templates

### Edit Existing Templates

Templates are in `templates/` folder. Edit the HTML and use Handlebars syntax:

```html
<p>Hi {{firstName}},</p>
<p>We noticed {{company}} in {{city}}...</p>
```

### Change Subject Line

Add this comment at the top of your HTML template:

```html
<!-- SUBJECT: Your Custom Subject with {{variables}} -->
```

### Create New Templates

1. Copy an existing template
2. Modify HTML and styling
3. Update subject line comment
4. Save in `templates/` folder
5. Use with `--template templates/yourtemplate.html`

## Best Practices

### Email Deliverability

1. **Warm up your domain** - Start with small batches (10-20/day) and increase gradually
2. **Use delays** - Set `DELAY_BETWEEN_EMAILS=3000` (3 seconds) or higher
3. **Respect daily limits** - Don't exceed `DAILY_LIMIT=100` initially
4. **Verify your domain** - Add SPF, DKIM, and DMARC records in Resend dashboard
5. **Personalize** - Use `{{firstName}}` and `{{company}}` variables
6. **Clean lists** - Remove invalid emails and unsubscribes

### Campaign Strategy

1. **Test first** - Always use `--mode test` before live
2. **Preview** - Use `--preview --dry-run` to check rendering
3. **Start small** - Send to 10-20 contacts first, monitor results
4. **Monitor logs** - Check `logs/sent_log.csv` for failures
5. **Track campaigns** - Use `--campaign` to organize different sends

### Legal Compliance

- ✅ Only email businesses you have a legitimate reason to contact
- ✅ Include clear unsubscribe link (already in templates)
- ✅ Honor unsubscribe requests immediately
- ✅ Include your business name and contact info
- ✅ Follow CAN-SPAM Act and GDPR guidelines

## Troubleshooting

### "Missing required environment variables"

**Solution:** Copy `.env.example` to `.env` and add your Resend API key.

### "Template validation failed"

**Solution:** Check your HTML template for Handlebars syntax errors. Use `--preview` to test.

### "Daily limit reached"

**Solution:** Wait until tomorrow or increase `DAILY_LIMIT` in `.env` (not recommended for new senders).

### Emails going to spam

**Solution:**
1. Verify your domain in Resend dashboard
2. Add SPF/DKIM records
3. Reduce sending rate
4. Improve email content (less sales-y, more value)
5. Use a custom domain instead of `resend.dev`

### "Rate limited" or 429 errors

**Solution:** The system automatically retries. Increase `DELAY_BETWEEN_EMAILS` in `.env`.

### Script crashes

**Solution:** The system auto-saves checkpoints every 10 emails. Resume with:

```bash
node index.js --mode live --campaign "your_campaign_id"
```

## Project Structure

```
email-campaign-sender/
├── index.js                 # Main CLI application
├── config.js                # Configuration loader
├── emailSender.js           # Resend email logic
├── csvReader.js             # CSV parsing
├── logger.js                # Logging system
├── package.json             # Dependencies
├── .env.example             # Environment template
├── .env                     # Your configuration (not in git)
├── .gitignore              # Git ignore rules
├── README.md               # This file
├── templates/
│   ├── realestate.html     # Real estate template
│   ├── plumbers.html       # Plumbers template
│   └── solar.html          # Solar template
├── data/
│   └── contacts.csv        # Your contacts (not in git)
└── logs/
    ├── sent_log.csv        # Send history (not in git)
    └── checkpoint.json     # Resume checkpoint (not in git)
```

## NPM Scripts

```bash
# Start with default settings
npm start

# Test mode (send 1 test email)
npm test

# Preview mode
npm run preview
```

## Advanced Features

### Resume from Checkpoint

If the script is interrupted, it saves progress every 10 emails:

```bash
# Start campaign
node index.js --mode live --campaign "my_campaign" --limit 100

# If interrupted, resume with same campaign ID
node index.js --mode live --campaign "my_campaign"
```

### Custom Delay for Each Template

```bash
# Real estate - slower pace
node index.js --template templates/realestate.html --delay 5000

# Plumbers - moderate pace
node index.js --template templates/plumbers.html --delay 3000
```

### Dry Run Testing

Test everything without sending:

```bash
node index.js --dry-run --contacts data/mylist.csv --template templates/realestate.html
```

## Support

For issues or questions:

1. Check the [Troubleshooting](#troubleshooting) section
2. Review [Resend API Documentation](https://resend.com/docs)
3. Check logs in `logs/sent_log.csv` for error details

## License

MIT License - Feel free to use and modify for your projects.

## Changelog

### Version 1.0.0 (2025-11-19)

- Initial release
- Resend API integration
- Three professional templates (real estate, plumbers, solar)
- CSV parsing with flexible column mapping
- Comprehensive logging and tracking
- Rate limiting and retry logic
- Test mode and preview mode
- Auto-checkpoint and resume capability
- Progress bar and colored output
- Daily limit enforcement
- Duplicate detection

---

**Happy Sending! 📧**

Remember: Quality over quantity. Send personalized, valuable emails to build relationships, not spam.

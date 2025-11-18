# Professional Email Campaign Sender

A production-ready bulk email campaign system built with Python and SendGrid API. Send personalized, trackable email campaigns with advanced features like rate limiting, retry logic, duplicate prevention, and comprehensive logging.

## Features

- **SendGrid Integration**: Leverages SendGrid's powerful API for reliable email delivery
- **Personalization**: Dynamic template variables for personalized emails
- **Rate Limiting**: Configurable delays between sends to avoid hitting API limits
- **Daily Limits**: Enforced sending limits with automatic tracking
- **Retry Logic**: Automatic retry with exponential backoff (up to 3 attempts)
- **Duplicate Prevention**: Checks logs to avoid sending to the same contact twice
- **Comprehensive Logging**: Detailed CSV logs tracking every send attempt
- **Email Validation**: Validates email addresses before sending
- **Progress Tracking**: Real-time progress bar and time estimates
- **Open & Click Tracking**: Built-in SendGrid tracking for engagement metrics
- **Test & Live Modes**: Safe testing before going live
- **Dry Run**: Preview campaigns without actually sending
- **Mobile-Responsive Templates**: Professional HTML templates that work on all devices

## Prerequisites

- Python 3.8 or higher
- SendGrid account with API key
- Basic understanding of command-line operations

## Installation

### 1. Clone or Download

Download this project to your local machine.

### 2. Create Virtual Environment (Recommended)

```bash
cd email_campaign_sender
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. SendGrid Setup

#### Get Your SendGrid API Key:

1. Sign up for a free SendGrid account at https://signup.sendgrid.com/
2. Navigate to **Settings** → **API Keys**
3. Click **Create API Key**
4. Choose **Restricted Access** and enable:
   - **Mail Send** → Full Access
5. Copy the generated API key (you'll only see it once!)

#### Configure Environment Variables:

```bash
# Copy the example file
cp .env.example .env

# Edit .env with your credentials
nano .env  # or use any text editor
```

Update `.env` with your details:

```env
SENDGRID_API_KEY=SG.your_actual_api_key_here
FROM_EMAIL=noreply@yourdomain.com
FROM_NAME=Your Company Name
DAILY_LIMIT=100
DELAY_BETWEEN_EMAILS=2
UNSUBSCRIBE_URL=https://yourwebsite.com/unsubscribe
ENABLE_OPEN_TRACKING=true
ENABLE_CLICK_TRACKING=true
```

**Important**: Make sure `.env` is listed in `.gitignore` to keep your API key secure!

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `SENDGRID_API_KEY` | Your SendGrid API key | **Required** |
| `FROM_EMAIL` | Sender email address | **Required** |
| `FROM_NAME` | Sender display name | Email Campaign Sender |
| `DAILY_LIMIT` | Maximum emails per day | 100 |
| `DELAY_BETWEEN_EMAILS` | Seconds between each send | 2 |
| `UNSUBSCRIBE_URL` | URL for unsubscribe link | - |
| `ENABLE_OPEN_TRACKING` | Track email opens | true |
| `ENABLE_CLICK_TRACKING` | Track link clicks | true |

### Contact CSV Format

Your `data/contacts.csv` must include these columns:

| Column | Required | Description |
|--------|----------|-------------|
| `first_name` | Yes | Contact's first name |
| `last_name` | Yes | Contact's last name |
| `email` | Yes | Contact's email address |
| `company` | No | Company name |
| `trade` | No | Trade/industry |
| `city` | No | City |
| `portal_name` | No | Portal/platform name |
| `total_bids_count` | No | Number of bids |
| `campaign_id` | No | Campaign identifier |

**Sample CSV:**

```csv
first_name,last_name,email,company,trade,city,portal_name,total_bids_count,campaign_id
John,Doe,john@example.com,Acme Corp,Construction,Austin,BuildPortal,25,nov_2025
```

### Email Template Variables

Available template variables (use in HTML as `{{VARIABLE_NAME}}`):

- `{{FIRST_NAME}}` - Contact's first name
- `{{LAST_NAME}}` - Contact's last name
- `{{EMAIL}}` - Contact's email
- `{{COMPANY}}` - Company name
- `{{TRADE}}` - Trade/industry
- `{{CITY}}` - City
- `{{PORTAL_NAME}}` - Portal name
- `{{TOTAL_BIDS_COUNT}}` - Bid count
- `{{CAMPAIGN_ID}}` - Campaign ID
- `{{CURRENT_DATE}}` - Current date (auto-generated)
- `{{UNSUBSCRIBE_URL}}` - Unsubscribe URL

## Usage

### Basic Commands

#### Dry Run (Preview without sending)

```bash
python email_sender.py --dry-run
```

This shows exactly what will be sent without actually sending any emails.

#### Test Mode (Send to first 5 contacts)

```bash
python email_sender.py --mode test --limit 5 --delay 2
```

#### Live Campaign

```bash
python email_sender.py --mode live --campaign "construction_bids_nov_2025"
```

### Advanced Options

#### Custom Contact List

```bash
python email_sender.py --contacts /path/to/custom_contacts.csv
```

#### Custom Template

```bash
python email_sender.py --template /path/to/custom_template.html
```

#### Send Limited Batch

```bash
python email_sender.py --mode live --limit 50 --delay 3
```

#### Named Campaign

```bash
python email_sender.py --mode live --campaign "holiday_promo_2025" --limit 100
```

### Command-Line Options

| Option | Description | Example |
|--------|-------------|---------|
| `--mode` | Send mode: `test` or `live` | `--mode live` |
| `--limit` | Max emails to send in this run | `--limit 100` |
| `--delay` | Seconds between emails | `--delay 3` |
| `--campaign` | Campaign identifier | `--campaign "promo_nov"` |
| `--contacts` | Path to contacts CSV | `--contacts data/list.csv` |
| `--template` | Path to HTML template | `--template templates/promo.html` |
| `--dry-run` | Preview without sending | `--dry-run` |

## How It Works

### Email Sending Flow

1. **Load Configuration**: Reads `.env` file for credentials and settings
2. **Validate Settings**: Checks for required API keys and valid email addresses
3. **Load Contacts**: Imports contacts from CSV and validates email addresses
4. **Check Daily Limit**: Ensures you haven't exceeded daily sending quota
5. **Filter Duplicates**: Checks logs to prevent sending to same contact twice
6. **Personalize Emails**: Replaces template variables with contact data
7. **Send with Retry**: Attempts to send each email (retries up to 3 times on failure)
8. **Log Results**: Records every attempt in `logs/sent_log.csv`
9. **Generate Report**: Shows success rate, failures, and statistics

### Safety Features

- **Confirmation Prompt**: Asks for confirmation before sending in live mode
- **Daily Limit Enforcement**: Automatically stops when limit reached
- **Duplicate Detection**: Won't send to same email/campaign combination twice
- **Email Validation**: Skips invalid email addresses
- **Dry Run Mode**: Test everything without sending
- **Comprehensive Logging**: Track every single send attempt

## Logging

### Log File Location

All sends are logged to: `logs/sent_log.csv`

### Log Fields

| Field | Description |
|-------|-------------|
| `timestamp` | ISO format timestamp |
| `recipient_email` | Recipient's email address |
| `recipient_name` | Recipient's full name |
| `status` | `success` or `failed` |
| `sendgrid_message_id` | SendGrid's unique message ID |
| `error_message` | Error details (if failed) |
| `retry_count` | Number of retry attempts |
| `campaign_id` | Campaign identifier |

### Viewing Logs

```bash
# View recent sends
tail -n 20 logs/sent_log.csv

# Count successful sends
grep "success" logs/sent_log.csv | wc -l

# Check failed sends
grep "failed" logs/sent_log.csv
```

## Tracking & Analytics

### SendGrid Dashboard

After sending, view detailed analytics in your SendGrid dashboard:

1. Login to SendGrid
2. Navigate to **Stats** → **Email Activity**
3. Filter by campaign name (category)
4. View opens, clicks, bounces, and more

### What's Tracked

- **Opens**: When recipients open the email (if tracking enabled)
- **Clicks**: When recipients click links (if tracking enabled)
- **Bounces**: Emails that couldn't be delivered
- **Spam Reports**: Recipients who marked as spam
- **Unsubscribes**: Recipients who clicked unsubscribe

## Troubleshooting

### Common Issues

#### "SENDGRID_API_KEY is not set"

**Solution**: Make sure you've created a `.env` file (copy from `.env.example`) and added your API key.

```bash
cp .env.example .env
# Edit .env and add your API key
```

#### "Daily limit reached"

**Solution**: Either wait until tomorrow, or increase `DAILY_LIMIT` in your `.env` file.

#### "Invalid email address" warnings

**Solution**: Check your `contacts.csv` for malformed email addresses. The system will skip invalid emails automatically.

#### "SendGrid returned status code 401"

**Solution**: Your API key is invalid or expired. Generate a new one from SendGrid dashboard.

#### "SendGrid returned status code 429"

**Solution**: You're hitting rate limits. Increase the `--delay` between emails.

```bash
python email_sender.py --delay 5  # 5 seconds between sends
```

#### "No contacts to send to"

**Solution**: All contacts have already been sent this campaign. Either:
- Use a different `--campaign` name
- Add new contacts to CSV
- Delete `logs/sent_log.csv` to reset (use with caution!)

### Testing SendGrid Connection

Test if your API key works:

```python
python -c "from sendgrid import SendGridAPIClient; import config; client = SendGridAPIClient(config.SENDGRID_API_KEY); print('✓ API key valid!')"
```

### Verbose Logging

For debugging, you can modify `email_sender.py` to add more print statements or use Python's logging module.

## Best Practices

### Before Going Live

1. **Test with small group**: Use `--limit 5` first
2. **Check template rendering**: Use `--dry-run` to preview
3. **Verify sender email**: Make sure it's verified in SendGrid
4. **Review content**: Double-check for typos and broken links
5. **Test unsubscribe link**: Ensure it works

### During Campaign

1. **Monitor SendGrid dashboard**: Watch for bounces and spam reports
2. **Start slow**: Use longer delays for first campaign
3. **Check logs**: Monitor `logs/sent_log.csv` for errors
4. **Stay under limits**: Don't exceed free tier limits (100 emails/day)

### After Campaign

1. **Review analytics**: Check open rates and click rates
2. **Clean contact list**: Remove bounced emails
3. **Archive logs**: Back up `logs/sent_log.csv`
4. **Gather feedback**: Monitor replies and unsubscribes

## SendGrid Free Tier Limits

- **100 emails/day** forever free
- All essential features included
- Email validation (100 validations/month)
- 30 days of email activity history

For higher volume, consider upgrading to a paid plan.

## Security Notes

- **Never commit `.env`**: It contains your API key
- **Use restricted API keys**: Only grant "Mail Send" permission
- **Rotate keys regularly**: Generate new keys periodically
- **Monitor for abuse**: Watch SendGrid activity for unauthorized sends
- **Validate inputs**: System validates emails, but review CSV data

## Customization

### Custom Email Template

1. Copy `templates/email_template.html`
2. Modify HTML and CSS (keep inline CSS for email compatibility)
3. Use template variables like `{{FIRST_NAME}}`
4. Test with `--dry-run`
5. Use with `--template path/to/custom.html`

### Custom Subject Lines

Edit `email_sender.py` around line 372:

```python
email_subject = f"Your Custom Subject for {{FIRST_NAME}}"
```

### Add More Variables

1. Add column to `contacts.csv`
2. Update template to use `{{NEW_VARIABLE}}`
3. System automatically passes all CSV columns to template

## Project Structure

```
email_campaign_sender/
├── email_sender.py          # Main application script
├── config.py                # Configuration management
├── requirements.txt         # Python dependencies
├── .env.example             # Template for environment variables
├── .env                     # Your actual credentials (git-ignored)
├── .gitignore               # Ignore sensitive files
├── README.md                # This file
├── templates/
│   └── email_template.html  # HTML email template
├── data/
│   └── contacts.csv         # Sample contacts (replace with yours)
└── logs/
    └── sent_log.csv         # Send history (auto-generated)
```

## Support

For issues, bugs, or feature requests:

1. Check the troubleshooting section above
2. Review SendGrid documentation: https://docs.sendgrid.com/
3. Check SendGrid status: https://status.sendgrid.com/

## License

This project is provided as-is for educational and commercial use.

## Changelog

### Version 1.0.0 (November 2025)
- Initial release
- SendGrid integration
- CSV contact management
- HTML templating with Jinja2
- Rate limiting and daily limits
- Retry logic with exponential backoff
- Comprehensive logging
- Command-line interface
- Test and live modes
- Dry run capability

---

**Ready to send your first campaign?**

```bash
python email_sender.py --mode test --limit 5 --dry-run
```

Good luck with your email campaigns! 🚀

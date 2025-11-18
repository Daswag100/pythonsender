#!/usr/bin/env python3
"""
Professional Bulk Email Campaign Sender using SendGrid API

Features:
- Personalized bulk emails via SendGrid Python SDK
- CSV contact management
- HTML template with dynamic variables
- Rate limiting and daily sending limits
- Comprehensive logging and error handling
- Retry logic with exponential backoff
- Command-line interface
"""

import os
import sys
import time
import csv
import json
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import click
import pandas as pd
from jinja2 import Template
from tqdm import tqdm
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail, Email, To, Content, TrackingSettings, ClickTracking, OpenTracking

import config


class EmailCampaignSender:
    """Main class for managing email campaign sending"""

    def __init__(
        self,
        contacts_file: str,
        template_file: str,
        campaign_id: str,
        mode: str = 'test',
        delay: int = None,
        daily_limit: int = None
    ):
        """
        Initialize the Email Campaign Sender

        Args:
            contacts_file: Path to CSV file with contacts
            template_file: Path to HTML email template
            campaign_id: Campaign identifier for tracking
            mode: 'test' or 'live' mode
            delay: Seconds between emails (overrides config)
            daily_limit: Maximum emails to send (overrides config)
        """
        self.contacts_file = Path(contacts_file)
        self.template_file = Path(template_file)
        self.campaign_id = campaign_id
        self.mode = mode
        self.delay = delay if delay is not None else config.DELAY_BETWEEN_EMAILS
        self.daily_limit = daily_limit if daily_limit is not None else config.DAILY_LIMIT

        # Validate configuration
        config.validate_config()

        # Initialize SendGrid client
        self.sg_client = SendGridAPIClient(config.SENDGRID_API_KEY)

        # Load email template
        self.template = self._load_template()

        # Stats tracking
        self.stats = {
            'total': 0,
            'success': 0,
            'failed': 0,
            'skipped': 0,
            'start_time': None,
            'end_time': None
        }

    def _load_template(self) -> Template:
        """Load and parse the HTML email template"""
        if not self.template_file.exists():
            raise FileNotFoundError(f"Template file not found: {self.template_file}")

        with open(self.template_file, 'r', encoding='utf-8') as f:
            return Template(f.read())

    def _load_contacts(self) -> pd.DataFrame:
        """Load contacts from CSV file"""
        if not self.contacts_file.exists():
            raise FileNotFoundError(f"Contacts file not found: {self.contacts_file}")

        # Required columns
        required_columns = ['first_name', 'last_name', 'email']

        try:
            df = pd.read_csv(self.contacts_file)
        except Exception as e:
            raise ValueError(f"Error reading contacts CSV: {e}")

        # Validate required columns
        missing_cols = set(required_columns) - set(df.columns)
        if missing_cols:
            raise ValueError(f"Missing required columns: {missing_cols}")

        # Validate email addresses
        df['email_valid'] = df['email'].apply(lambda x: bool(config.EMAIL_REGEX.match(str(x))))

        return df

    def _get_today_sent_count(self) -> int:
        """Get count of emails sent today from log"""
        if not config.SENT_LOG_FILE.exists():
            return 0

        try:
            df = pd.read_csv(config.SENT_LOG_FILE)
            today = datetime.now().date().isoformat()
            today_df = df[df['timestamp'].str.startswith(today)]
            # Count only successful sends
            return len(today_df[today_df['status'] == 'success'])
        except Exception as e:
            click.echo(f"Warning: Could not read sent log: {e}", err=True)
            return 0

    def _check_already_sent(self, email: str, campaign_id: str) -> bool:
        """Check if email was already sent in this campaign"""
        if not config.SENT_LOG_FILE.exists():
            return False

        try:
            df = pd.read_csv(config.SENT_LOG_FILE)
            # Check for successful sends to this email in this campaign
            already_sent = df[
                (df['recipient_email'] == email) &
                (df['campaign_id'] == campaign_id) &
                (df['status'] == 'success')
            ]
            return len(already_sent) > 0
        except Exception as e:
            click.echo(f"Warning: Could not check sent log: {e}", err=True)
            return False

    def _personalize_template(self, contact: Dict) -> str:
        """Personalize email template with contact data"""
        # Prepare template variables
        template_vars = {
            'FIRST_NAME': contact.get('first_name', ''),
            'LAST_NAME': contact.get('last_name', ''),
            'EMAIL': contact.get('email', ''),
            'COMPANY': contact.get('company', 'your company'),
            'TRADE': contact.get('trade', 'your trade'),
            'CITY': contact.get('city', 'your city'),
            'PORTAL_NAME': contact.get('portal_name', 'BuildPortal'),
            'TOTAL_BIDS_COUNT': contact.get('total_bids_count', '0'),
            'CAMPAIGN_ID': self.campaign_id,
            'CURRENT_DATE': datetime.now().strftime('%B %d, %Y'),
            'UNSUBSCRIBE_URL': config.UNSUBSCRIBE_URL
        }

        # Render template
        return self.template.render(**template_vars)

    def _send_email(
        self,
        to_email: str,
        to_name: str,
        subject: str,
        html_content: str,
        retry_count: int = 0
    ) -> Tuple[bool, Optional[str], Optional[str]]:
        """
        Send a single email via SendGrid

        Args:
            to_email: Recipient email address
            to_name: Recipient name
            subject: Email subject
            html_content: HTML email content
            retry_count: Current retry attempt number

        Returns:
            Tuple of (success, message_id, error_message)
        """
        try:
            # Create email message
            message = Mail(
                from_email=Email(config.FROM_EMAIL, config.FROM_NAME),
                to_emails=To(to_email, to_name),
                subject=subject,
                html_content=Content("text/html", html_content)
            )

            # Configure tracking
            tracking_settings = TrackingSettings()
            tracking_settings.click_tracking = ClickTracking(
                enable=config.ENABLE_CLICK_TRACKING,
                enable_text=False
            )
            tracking_settings.open_tracking = OpenTracking(
                enable=config.ENABLE_OPEN_TRACKING
            )
            message.tracking_settings = tracking_settings

            # Add categories for organization
            message.categories = [self.campaign_id, self.mode]

            # Send email
            response = self.sg_client.send(message)

            # Check response
            if response.status_code in [200, 201, 202]:
                # Extract message ID from headers
                message_id = response.headers.get('X-Message-Id', 'unknown')
                return True, message_id, None
            else:
                error_msg = f"SendGrid returned status code {response.status_code}"
                return False, None, error_msg

        except Exception as e:
            error_msg = str(e)

            # Check if we should retry
            if retry_count < config.MAX_RETRIES:
                # Exponential backoff
                wait_time = config.RETRY_BACKOFF_BASE ** (retry_count + 1)
                click.echo(f"  Retrying in {wait_time}s (attempt {retry_count + 1}/{config.MAX_RETRIES})...", err=True)
                time.sleep(wait_time)

                # Retry
                return self._send_email(to_email, to_name, subject, html_content, retry_count + 1)
            else:
                return False, None, error_msg

    def _log_send(
        self,
        recipient_email: str,
        recipient_name: str,
        status: str,
        message_id: Optional[str] = None,
        error_message: Optional[str] = None,
        retry_count: int = 0
    ):
        """Log email send attempt to CSV"""
        # Ensure logs directory exists
        config.LOGS_DIR.mkdir(exist_ok=True)

        # Prepare log entry
        log_entry = {
            'timestamp': datetime.now().isoformat(),
            'recipient_email': recipient_email,
            'recipient_name': recipient_name,
            'status': status,
            'sendgrid_message_id': message_id or '',
            'error_message': error_message or '',
            'retry_count': retry_count,
            'campaign_id': self.campaign_id
        }

        # Write to CSV
        file_exists = config.SENT_LOG_FILE.exists()
        with open(config.SENT_LOG_FILE, 'a', newline='', encoding='utf-8') as f:
            writer = csv.DictWriter(f, fieldnames=log_entry.keys())
            if not file_exists:
                writer.writeheader()
            writer.writerow(log_entry)

    def send_campaign(self, limit: Optional[int] = None, dry_run: bool = False) -> Dict:
        """
        Send email campaign to all contacts

        Args:
            limit: Maximum number of emails to send (overrides daily limit)
            dry_run: If True, don't actually send emails

        Returns:
            Statistics dictionary
        """
        # Load contacts
        click.echo(f"\nLoading contacts from {self.contacts_file}...")
        contacts_df = self._load_contacts()
        click.echo(f"Loaded {len(contacts_df)} contacts")

        # Filter invalid emails
        invalid_emails = contacts_df[~contacts_df['email_valid']]
        if len(invalid_emails) > 0:
            click.echo(f"\nWarning: Skipping {len(invalid_emails)} invalid email addresses:")
            for _, row in invalid_emails.iterrows():
                click.echo(f"  - {row['email']}", err=True)

        contacts_df = contacts_df[contacts_df['email_valid']]

        # Check daily limit
        today_sent = self._get_today_sent_count()
        remaining_today = self.daily_limit - today_sent

        if remaining_today <= 0:
            click.echo(f"\nDaily limit reached! Already sent {today_sent}/{self.daily_limit} emails today.", err=True)
            return self.stats

        click.echo(f"Daily limit: {today_sent}/{self.daily_limit} used, {remaining_today} remaining")

        # Determine how many to send
        max_to_send = min(len(contacts_df), remaining_today)
        if limit:
            max_to_send = min(max_to_send, limit)

        contacts_to_send = contacts_df.head(max_to_send)

        # Filter out already sent
        click.echo(f"\nChecking for duplicate sends...")
        contacts_list = []
        for _, contact in contacts_to_send.iterrows():
            if not self._check_already_sent(contact['email'], self.campaign_id):
                contacts_list.append(contact.to_dict())
            else:
                self.stats['skipped'] += 1
                click.echo(f"  Skipping {contact['email']} (already sent in this campaign)")

        if not contacts_list:
            click.echo("\nNo contacts to send to (all already sent or invalid).")
            return self.stats

        # Show summary
        click.echo(f"\n{'='*60}")
        click.echo(f"CAMPAIGN SUMMARY")
        click.echo(f"{'='*60}")
        click.echo(f"Campaign ID: {self.campaign_id}")
        click.echo(f"Mode: {self.mode.upper()}")
        click.echo(f"Contacts to send: {len(contacts_list)}")
        click.echo(f"Delay between emails: {self.delay} seconds")
        click.echo(f"Template: {self.template_file.name}")
        click.echo(f"Dry run: {dry_run}")
        click.echo(f"{'='*60}\n")

        # Confirm in live mode
        if self.mode == 'live' and not dry_run:
            if not click.confirm('Proceed with sending?'):
                click.echo("Campaign cancelled.")
                return self.stats

        # Email subject (you can customize this)
        email_subject = f"Exclusive Construction Opportunities for {'{FIRST_NAME}'}"

        # Start sending
        self.stats['start_time'] = datetime.now()
        self.stats['total'] = len(contacts_list)

        click.echo(f"Starting campaign send...\n")

        # Progress bar
        with tqdm(total=len(contacts_list), desc="Sending emails", unit="email") as pbar:
            for i, contact in enumerate(contacts_list):
                recipient_email = contact['email']
                recipient_name = f"{contact.get('first_name', '')} {contact.get('last_name', '')}".strip()

                # Personalize subject
                subject = email_subject.replace('{FIRST_NAME}', contact.get('first_name', 'there'))

                # Personalize content
                html_content = self._personalize_template(contact)

                # Send email (unless dry run)
                if dry_run:
                    click.echo(f"[DRY RUN] Would send to: {recipient_email} ({recipient_name})")
                    success = True
                    message_id = "dry-run-id"
                    error_msg = None
                else:
                    success, message_id, error_msg = self._send_email(
                        recipient_email,
                        recipient_name,
                        subject,
                        html_content
                    )

                # Update stats and log
                if success:
                    self.stats['success'] += 1
                    status = 'success'
                else:
                    self.stats['failed'] += 1
                    status = 'failed'
                    click.echo(f"\nFailed to send to {recipient_email}: {error_msg}", err=True)

                # Log the send
                if not dry_run:
                    self._log_send(
                        recipient_email,
                        recipient_name,
                        status,
                        message_id,
                        error_msg,
                        retry_count=0
                    )

                # Update progress bar
                pbar.update(1)

                # Rate limiting (except for last email)
                if i < len(contacts_list) - 1 and not dry_run:
                    time.sleep(self.delay)

        self.stats['end_time'] = datetime.now()

        # Print final report
        self._print_report()

        return self.stats

    def _print_report(self):
        """Print final campaign report"""
        duration = (self.stats['end_time'] - self.stats['start_time']).total_seconds()

        click.echo(f"\n{'='*60}")
        click.echo(f"CAMPAIGN REPORT")
        click.echo(f"{'='*60}")
        click.echo(f"Total processed: {self.stats['total']}")
        click.echo(f"Successfully sent: {self.stats['success']}")
        click.echo(f"Failed: {self.stats['failed']}")
        click.echo(f"Skipped (duplicates): {self.stats['skipped']}")

        if self.stats['total'] > 0:
            success_rate = (self.stats['success'] / self.stats['total']) * 100
            click.echo(f"Success rate: {success_rate:.1f}%")

        click.echo(f"Duration: {duration:.1f} seconds")
        click.echo(f"Campaign ID: {self.campaign_id}")
        click.echo(f"{'='*60}\n")


@click.command()
@click.option('--mode', type=click.Choice(['test', 'live']), default='test',
              help='Send mode: "test" or "live"')
@click.option('--limit', type=int, default=None,
              help='Maximum emails to send in this run')
@click.option('--delay', type=int, default=None,
              help='Seconds between each email')
@click.option('--campaign', default=f'campaign_{datetime.now().strftime("%Y%m%d")}',
              help='Campaign identifier for tracking')
@click.option('--contacts', type=click.Path(exists=True), default=None,
              help='Path to contacts CSV file')
@click.option('--template', type=click.Path(exists=True), default=None,
              help='Path to HTML email template')
@click.option('--dry-run', is_flag=True,
              help='Preview campaign without actually sending')
def main(mode, limit, delay, campaign, contacts, template, dry_run):
    """
    Professional Bulk Email Campaign Sender using SendGrid

    Examples:

        # Test mode with 10 emails
        python email_sender.py --mode test --limit 10 --delay 2

        # Live campaign
        python email_sender.py --mode live --campaign "construction_bids_nov_2025"

        # Dry run to preview
        python email_sender.py --dry-run
    """
    try:
        # Use default paths if not provided
        contacts_file = contacts or config.DEFAULT_CONTACTS_FILE
        template_file = template or config.DEFAULT_TEMPLATE_FILE

        # Create sender
        sender = EmailCampaignSender(
            contacts_file=contacts_file,
            template_file=template_file,
            campaign_id=campaign,
            mode=mode,
            delay=delay
        )

        # Send campaign
        sender.send_campaign(limit=limit, dry_run=dry_run)

    except Exception as e:
        click.echo(f"\nError: {e}", err=True)
        sys.exit(1)


if __name__ == '__main__':
    main()

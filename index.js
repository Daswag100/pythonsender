#!/usr/bin/env node

/**
 * Professional Bulk Email Campaign Sender
 * CLI application for sending personalized emails via Resend API
 */

const { program } = require('commander');
const chalk = require('chalk');
const cliProgress = require('cli-progress');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const readline = require('readline');

const config = require('./config');
const EmailSender = require('./emailSender');
const Logger = require('./logger');
const {
  readContacts,
  filterValidContacts,
  removeDuplicates,
} = require('./csvReader');

// Global state
let emailsSent = 0;
let emailsFailed = 0;
let emailsSkipped = 0;
let startTime = Date.now();
let gracefulShutdown = false;

/**
 * Sleep for specified milliseconds
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Ask user for confirmation
 * @param {string} question - Question to ask
 * @returns {Promise<boolean>} True if user confirms
 */
async function confirm(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(chalk.yellow(`${question} (yes/no): `), (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y');
    });
  });
}

/**
 * Save checkpoint for resume capability
 * @param {string} campaignId - Campaign ID
 * @param {number} index - Current index
 */
async function saveCheckpoint(campaignId, index) {
  const checkpoint = {
    campaignId,
    index,
    timestamp: new Date().toISOString(),
  };
  await fs.writeFile(
    config.paths.checkpointFile,
    JSON.stringify(checkpoint, null, 2)
  );
}

/**
 * Load checkpoint if exists
 * @param {string} campaignId - Campaign ID
 * @returns {Promise<number|null>} Index to resume from or null
 */
async function loadCheckpoint(campaignId) {
  try {
    if (!fsSync.existsSync(config.paths.checkpointFile)) {
      return null;
    }
    const data = await fs.readFile(config.paths.checkpointFile, 'utf-8');
    const checkpoint = JSON.parse(data);
    if (checkpoint.campaignId === campaignId) {
      return checkpoint.index;
    }
    return null;
  } catch (error) {
    return null;
  }
}

/**
 * Clear checkpoint file
 */
async function clearCheckpoint() {
  try {
    if (fsSync.existsSync(config.paths.checkpointFile)) {
      await fs.unlink(config.paths.checkpointFile);
    }
  } catch (error) {
    // Ignore errors
  }
}

/**
 * Display summary report
 * @param {string} campaignId - Campaign ID
 * @param {number} total - Total processed
 */
function displaySummary(campaignId, total) {
  const duration = Date.now() - startTime;
  const minutes = Math.floor(duration / 60000);
  const seconds = Math.floor((duration % 60000) / 1000);
  const avgTime = total > 0 ? (duration / total / 1000).toFixed(2) : 0;

  console.log('\n' + chalk.bold.blue('═'.repeat(60)));
  console.log(chalk.bold.blue('  CAMPAIGN SUMMARY'));
  console.log(chalk.bold.blue('═'.repeat(60)));

  if (campaignId) {
    console.log(chalk.cyan(`  Campaign: ${campaignId}`));
  }

  console.log(chalk.white(`  Total processed: ${total}`));
  console.log(
    chalk.green(`  ✓ Sent: ${emailsSent} (${((emailsSent / total) * 100).toFixed(1)}%)`)
  );
  console.log(
    chalk.yellow(`  ⊘ Skipped: ${emailsSkipped} (${((emailsSkipped / total) * 100).toFixed(1)}%)`)
  );
  console.log(
    chalk.red(`  ✗ Failed: ${emailsFailed} (${((emailsFailed / total) * 100).toFixed(1)}%)`)
  );
  console.log(chalk.white(`  Time: ${minutes}m ${seconds}s`));
  console.log(chalk.white(`  Average: ${avgTime}s per email`));
  console.log(chalk.bold.blue('═'.repeat(60)) + '\n');
}

/**
 * Handle graceful shutdown
 * @param {string} campaignId - Campaign ID
 * @param {number} currentIndex - Current processing index
 */
async function handleShutdown(campaignId, currentIndex) {
  if (gracefulShutdown) return;
  gracefulShutdown = true;

  console.log(chalk.yellow('\n\nShutting down gracefully...'));

  if (campaignId && currentIndex > 0) {
    await saveCheckpoint(campaignId, currentIndex);
    console.log(chalk.green(`Checkpoint saved at index ${currentIndex}`));
  }

  displaySummary(campaignId, currentIndex);
  process.exit(0);
}

/**
 * Main campaign execution function
 * @param {Object} options - CLI options
 */
async function runCampaign(options) {
  console.log(chalk.bold.blue('\n🚀 Email Campaign Sender\n'));

  const {
    mode,
    limit,
    delay,
    campaign: campaignId,
    contacts: contactsPath,
    template: templatePath,
    dryRun,
    preview,
  } = options;

  // Initialize modules
  const emailSender = new EmailSender();
  const logger = new Logger();
  await logger.initialize();

  // Setup graceful shutdown
  process.on('SIGINT', () => handleShutdown(campaignId, emailsSent + emailsFailed + emailsSkipped));
  process.on('SIGTERM', () => handleShutdown(campaignId, emailsSent + emailsFailed + emailsSkipped));

  try {
    // Validate template
    console.log(chalk.cyan(`📄 Validating template: ${templatePath}`));
    const validation = await emailSender.validateTemplate(templatePath);

    if (!validation.valid) {
      console.error(chalk.red(`❌ Template validation failed: ${validation.error}`));
      process.exit(1);
    }

    console.log(chalk.green(`✓ Template valid`));
    console.log(chalk.gray(`  Subject: ${validation.subject}`));

    // Read contacts
    console.log(chalk.cyan(`\n📋 Reading contacts from: ${contactsPath}`));
    const allContacts = await readContacts(contactsPath);
    console.log(chalk.white(`  Found ${allContacts.length} contacts`));

    // Filter valid emails
    const { valid, invalid } = filterValidContacts(allContacts);
    console.log(chalk.green(`  ✓ Valid emails: ${valid.length}`));
    if (invalid.length > 0) {
      console.log(chalk.yellow(`  ⊘ Invalid emails: ${invalid.length}`));
    }

    // Remove duplicates
    const { unique, duplicates } = removeDuplicates(valid);
    if (duplicates.length > 0) {
      console.log(chalk.yellow(`  ⊘ Duplicate emails removed: ${duplicates.length}`));
    }

    let contacts = unique;

    // Check daily limit
    const todaysSends = await logger.getTodaysSendCount();
    const remaining = config.limits.dailyLimit - todaysSends;

    console.log(chalk.cyan(`\n📊 Daily limit: ${config.limits.dailyLimit}`));
    console.log(chalk.white(`  Already sent today: ${todaysSends}`));
    console.log(chalk.white(`  Remaining: ${remaining}`));

    if (remaining <= 0 && !dryRun) {
      console.error(chalk.red('\n❌ Daily limit reached. Cannot send more emails today.'));
      process.exit(1);
    }

    // Apply limit
    const maxToSend = Math.min(limit, remaining, contacts.length);
    contacts = contacts.slice(0, maxToSend);

    console.log(chalk.cyan(`\n📮 Emails to process: ${contacts.length}`));

    // Preview mode
    if (preview && contacts.length > 0) {
      console.log(chalk.bold.cyan('\n📧 PREVIEW MODE - First Email:\n'));
      const previewData = await emailSender.preview(contacts[0], templatePath);

      console.log(chalk.white(`From: ${previewData.from}`));
      console.log(chalk.white(`To: ${previewData.to}`));
      console.log(chalk.white(`Subject: ${previewData.subject}`));
      console.log(chalk.gray('\n--- HTML Content (truncated) ---'));
      console.log(previewData.html.substring(0, 500) + '...\n');

      if (dryRun) {
        console.log(chalk.yellow('✓ Preview complete (dry-run mode)'));
        return;
      }
    }

    // Dry run mode
    if (dryRun) {
      console.log(chalk.yellow('\n🔍 DRY RUN MODE - No emails will be sent\n'));
      contacts.forEach((contact, index) => {
        console.log(
          chalk.gray(
            `  ${index + 1}. ${contact.email} (${contact.company}) - ${contact.city || 'N/A'}`
          )
        );
      });
      console.log(chalk.green('\n✓ Dry run complete'));
      return;
    }

    // Confirmation for live mode
    if (mode === 'live' && contacts.length > 0) {
      const proceed = await confirm(
        `\nReady to send ${contacts.length} emails in LIVE mode?`
      );
      if (!proceed) {
        console.log(chalk.yellow('Campaign cancelled.'));
        return;
      }
    }

    // Test mode - send only to FROM_EMAIL
    if (mode === 'test') {
      console.log(chalk.yellow(`\n🧪 TEST MODE - Sending to ${config.email.fromEmail} only\n`));
      if (contacts.length > 0) {
        contacts[0].email = config.email.fromEmail;
        contacts = [contacts[0]];
      }
    }

    // Check for checkpoint
    const checkpointIndex = campaignId ? await loadCheckpoint(campaignId) : null;
    const startIndex = checkpointIndex || 0;

    if (startIndex > 0) {
      console.log(chalk.cyan(`\n♻️  Resuming from checkpoint at index ${startIndex}`));
      contacts = contacts.slice(startIndex);
    }

    // Initialize progress bar
    const progressBar = new cliProgress.SingleBar(
      {
        format:
          'Progress |' +
          chalk.cyan('{bar}') +
          '| {percentage}% | {value}/{total} | ETA: {eta}s',
        barCompleteChar: '\u2588',
        barIncompleteChar: '\u2591',
      },
      cliProgress.Presets.shades_classic
    );

    console.log(chalk.bold.green('\n📨 Starting campaign...\n'));
    progressBar.start(contacts.length, 0);

    // Send emails
    for (let i = 0; i < contacts.length; i++) {
      if (gracefulShutdown) break;

      const contact = contacts[i];
      const actualIndex = startIndex + i;

      // Check if already sent today
      if (await logger.wasSentToday(contact.email)) {
        await logger.log({
          recipient_email: contact.email,
          company_name: contact.company,
          status: 'skipped',
          error_message: 'Already sent today',
          campaign_id: campaignId,
          template_used: path.basename(templatePath),
        });
        emailsSkipped++;
        progressBar.update(i + 1);
        continue;
      }

      // Send email
      const result = await emailSender.sendToContact(contact, templatePath);

      if (result.success) {
        await logger.log({
          recipient_email: contact.email,
          company_name: contact.company,
          status: 'success',
          resend_message_id: result.messageId,
          retry_count: result.retryCount,
          campaign_id: campaignId,
          template_used: path.basename(templatePath),
        });
        emailsSent++;
        console.log(
          chalk.green(`✓ Sent to ${contact.email} (${contact.company})`)
        );
      } else {
        await logger.log({
          recipient_email: contact.email,
          company_name: contact.company,
          status: 'failed',
          error_message: result.error,
          retry_count: result.retryCount,
          campaign_id: campaignId,
          template_used: path.basename(templatePath),
        });
        emailsFailed++;
        console.log(
          chalk.red(`✗ Failed to send to ${contact.email}: ${result.error}`)
        );
      }

      progressBar.update(i + 1);

      // Save checkpoint every 10 emails
      if (campaignId && (i + 1) % 10 === 0) {
        await saveCheckpoint(campaignId, actualIndex + 1);
      }

      // Rate limiting delay
      if (i < contacts.length - 1) {
        await sleep(delay);
      }
    }

    progressBar.stop();

    // Clear checkpoint on successful completion
    if (campaignId) {
      await clearCheckpoint();
    }

    // Display summary
    displaySummary(campaignId, contacts.length);

    console.log(chalk.green('✅ Campaign completed successfully!\n'));
  } catch (error) {
    console.error(chalk.red(`\n❌ Error: ${error.message}`));
    console.error(chalk.gray(error.stack));
    process.exit(1);
  }
}

// CLI Configuration
program
  .name('email-campaign-sender')
  .description('Professional bulk email campaign sender using Resend API')
  .version('1.0.0');

program
  .option('--mode <mode>', 'Mode: "test" or "live"', 'test')
  .option('--limit <number>', 'Maximum emails to send', (val) => parseInt(val, 10), 100)
  .option('--delay <milliseconds>', 'Delay between emails', (val) => parseInt(val, 10), config.limits.delayBetweenEmails)
  .option('--campaign <id>', 'Campaign identifier for tracking')
  .option('--contacts <path>', 'Path to CSV file', config.paths.defaultContacts)
  .option('--template <path>', 'Path to HTML template', config.paths.defaultTemplate)
  .option('--dry-run', 'Preview only, do not send emails', false)
  .option('--preview', 'Show rendered HTML for first contact', false)
  .action((options) => {
    runCampaign(options);
  });

program.parse();

# Odoo Auto-Attendance

Automated check-in and check-out system for Odoo attendance tracking using Playwright.

## Features

- Automated daily check-in and check-out
- Configurable schedule via environment variables
- Prevents duplicate check-ins/check-outs on the same day
- Verification of successful attendance marking
- Error logging and screenshot capture
- Cross-platform support (macOS scheduler included)

## Prerequisites

- Node.js (v14 or higher)
- npm
- Odoo account with attendance tracking enabled

## Quick Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd odoo-auto-attendance
   ```

2. **Run the setup script**
   ```bash
   npm install
   node setup.js
   ```

   The setup script will:
   - Prompt you for your Odoo credentials
   - Create a `.env` file with your configuration
   - Install all dependencies
   - Install Playwright browsers
   - Optionally set up automated scheduling (macOS only)

3. **Done!** The system is ready to use.

## Manual Installation

If you prefer to set up manually:

1. **Install dependencies**
   ```bash
   npm install
   npx playwright install chromium
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```

   Edit `.env` and add your credentials:
   ```env
   ODOO_EMAIL=your.email@example.com
   ODOO_PASSWORD=your_password_here
   BASE_URL=https://erp.tbsolutions.mn
   TZ_NAME=Asia/Ulaanbaatar
   HEADLESS=1
   CHECKIN_TIME=08:30
   CHECKOUT_TIME=18:00
   ```

## Usage

### Manual Execution

```bash
# Check in
npm run checkin

# Check out
npm run checkout
```

### Automated Scheduling

#### macOS (launchd)

The setup script can automatically configure launchd jobs. Alternatively, you can manage them manually:

```bash
# View scheduled jobs
launchctl list | grep odoo

# Manually load jobs
launchctl load ~/Library/LaunchAgents/com.odoo.auto-checkin.plist
launchctl load ~/Library/LaunchAgents/com.odoo.auto-checkout.plist

# Unload jobs
launchctl unload ~/Library/LaunchAgents/com.odoo.auto-checkin.plist
launchctl unload ~/Library/LaunchAgents/com.odoo.auto-checkout.plist

# View logs
tail -f ~/Library/Logs/odoo_auto_checkin.log
tail -f ~/Library/Logs/odoo_auto_checkout.log
```

#### Linux/Windows

Set up a cron job (Linux) or Task Scheduler (Windows):

**Linux crontab example:**
```bash
# Edit crontab
crontab -e

# Add entries (adjust paths as needed)
30 8 * * 1-5 cd /path/to/odoo-auto-attendance && /usr/bin/node auto-checkin.js
0 18 * * 1-5 cd /path/to/odoo-auto-attendance && /usr/bin/node auto-checkout.js
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `ODOO_EMAIL` | Your Odoo login email | *Required* |
| `ODOO_PASSWORD` | Your Odoo password | *Required* |
| `BASE_URL` | Odoo server URL | `https://erp.tbsolutions.mn` |
| `DB_NAME` | Database name | `erp_production` |
| `TZ_NAME` | Timezone | `Asia/Ulaanbaatar` |
| `HEADLESS` | Run browser in headless mode (1=yes, 0=no) | `1` |
| `CHECKIN_TIME` | Scheduled check-in time (HH:MM) | `08:30` |
| `CHECKOUT_TIME` | Scheduled check-out time (HH:MM) | `18:00` |

## Troubleshooting

### Check logs

- **macOS**: `~/Library/Logs/odoo_auto_*.log`
- **Linux/Windows**: Check system temp directory (`/tmp` or `%TEMP%`)

### Common issues

1. **Credentials not working**: Verify your email and password in `.env`
2. **Browser not found**: Run `npx playwright install chromium`
3. **Scheduler not running**: Check if launchd jobs are loaded with `launchctl list | grep odoo`
4. **Already checked in today**: Lock files prevent duplicate actions. Delete lock files in temp directory to retry.

### Debug mode

To see the browser in action, set `HEADLESS=0` in your `.env` file:

```bash
HEADLESS=0 npm run checkin
```

## Security Notes

- The `.env` file contains sensitive credentials and is excluded from git
- Never commit your `.env` file to version control
- Consider using more secure credential storage for production use

## License

MIT

## Contributing

Pull requests are welcome! For major changes, please open an issue first to discuss what you would like to change.

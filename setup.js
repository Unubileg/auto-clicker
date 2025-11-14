const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');
const readline = require('readline');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function question(prompt) {
    return new Promise((resolve) => {
        rl.question(prompt, resolve);
    });
}

async function setup() {
    console.log('=== Odoo Auto-Attendance Setup ===\n');

    // Check if .env exists
    const envPath = path.join(__dirname, '.env');
    const envExamplePath = path.join(__dirname, '.env.example');

    if (fs.existsSync(envPath)) {
        const overwrite = await question('.env file already exists. Overwrite? (y/N): ');
        if (overwrite.toLowerCase() !== 'y') {
            console.log('Setup cancelled.');
            rl.close();
            return;
        }
    }

    console.log('\nPlease provide your Odoo credentials:\n');

    const email = await question('Odoo Email: ');
    const password = await question('Odoo Password: ');
    const baseUrl = await question('Odoo Server URL (press Enter for default: https://erp.tbsolutions.mn): ');
    const checkinTime = await question('Check-in time HH:MM (press Enter for default: 08:30): ');
    const checkoutTime = await question('Check-out time HH:MM (press Enter for default: 18:00): ');

    // Read .env.example and create .env
    let envContent = fs.readFileSync(envExamplePath, 'utf-8');

    envContent = envContent.replace('your.email@example.com', email);
    envContent = envContent.replace('your_password_here', password);

    if (baseUrl) {
        envContent = envContent.replace('BASE_URL=https://erp.tbsolutions.mn', `BASE_URL=${baseUrl}`);
    }

    if (checkinTime) {
        envContent = envContent.replace('CHECKIN_TIME=08:30', `CHECKIN_TIME=${checkinTime}`);
    }

    if (checkoutTime) {
        envContent = envContent.replace('CHECKOUT_TIME=18:00', `CHECKOUT_TIME=${checkoutTime}`);
    }

    fs.writeFileSync(envPath, envContent);
    console.log('\n✓ .env file created successfully!');

    // Install dependencies
    console.log('\nInstalling dependencies...');
    try {
        execSync('npm install', { stdio: 'inherit' });
        console.log('✓ Dependencies installed!');

        console.log('\nInstalling Playwright browsers...');
        execSync('npx playwright install chromium', { stdio: 'inherit' });
        console.log('✓ Playwright browsers installed!');
    } catch (error) {
        console.error('Error installing dependencies:', error.message);
        rl.close();
        process.exit(1);
    }

    // Ask about scheduler installation (macOS only)
    if (process.platform === 'darwin') {
        console.log('\n=== Scheduler Setup (macOS launchd) ===');
        const installScheduler = await question('\nWould you like to install the automated scheduler? (y/N): ');

        if (installScheduler.toLowerCase() === 'y') {
            await setupScheduler(checkinTime || '08:30', checkoutTime || '18:00');
        }
    } else {
        console.log('\n⚠ Automated scheduler setup is only available on macOS.');
        console.log('For other platforms, please set up a cron job or task scheduler manually.');
        console.log('Run "npm run checkin" for check-in and "npm run checkout" for check-out.');
    }

    console.log('\n=== Setup Complete! ===');
    console.log('\nYou can now run:');
    console.log('  npm run checkin   - Manual check-in');
    console.log('  npm run checkout  - Manual check-out');

    rl.close();
}

async function setupScheduler(checkinTime, checkoutTime) {
    const username = os.userInfo().username;
    const homeDir = os.homedir();
    const scriptDir = __dirname;
    const nodePath = execSync('which node', { encoding: 'utf-8' }).trim();

    // Parse times
    const [checkinHour, checkinMin] = checkinTime.split(':').map(Number);
    const [checkoutHour, checkoutMin] = checkoutTime.split(':').map(Number);

    // Create check-in plist
    const checkinPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.odoo.auto-checkin</string>
  <key>ProgramArguments</key>
  <array><string>${nodePath}</string><string>${scriptDir}/auto-checkin.js</string></array>
  <key>WorkingDirectory</key><string>${scriptDir}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin:/opt/homebrew/bin</string>
  </dict>
  <key>StartCalendarInterval</key>
  <array>
    <dict><key>Hour</key><integer>${checkinHour}</integer><key>Minute</key><integer>${checkinMin}</integer><key>Weekday</key><integer>1</integer></dict>
    <dict><key>Hour</key><integer>${checkinHour}</integer><key>Minute</key><integer>${checkinMin}</integer><key>Weekday</key><integer>2</integer></dict>
    <dict><key>Hour</key><integer>${checkinHour}</integer><key>Minute</key><integer>${checkinMin}</integer><key>Weekday</key><integer>3</integer></dict>
    <dict><key>Hour</key><integer>${checkinHour}</integer><key>Minute</key><integer>${checkinMin}</integer><key>Weekday</key><integer>4</integer></dict>
    <dict><key>Hour</key><integer>${checkinHour}</integer><key>Minute</key><integer>${checkinMin}</integer><key>Weekday</key><integer>5</integer></dict>
  </array>
  <key>StandardOutPath</key><string>${homeDir}/Library/Logs/odoo_auto_checkin.log</string>
  <key>StandardErrorPath</key><string>${homeDir}/Library/Logs/odoo_auto_checkin.err</string>
  <key>RunAtLoad</key><false/>
</dict>
</plist>
`;

    // Create check-out plist
    const checkoutPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.odoo.auto-checkout</string>
  <key>ProgramArguments</key>
  <array><string>${nodePath}</string><string>${scriptDir}/auto-checkout.js</string></array>
  <key>WorkingDirectory</key><string>${scriptDir}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin:/opt/homebrew/bin</string>
  </dict>
  <key>StartCalendarInterval</key>
  <array>
    <dict><key>Hour</key><integer>${checkoutHour}</integer><key>Minute</key><integer>${checkoutMin}</integer><key>Weekday</key><integer>1</integer></dict>
    <dict><key>Hour</key><integer>${checkoutHour}</integer><key>Minute</key><integer>${checkoutMin}</integer><key>Weekday</key><integer>2</integer></dict>
    <dict><key>Hour</key><integer>${checkoutHour}</integer><key>Minute</key><integer>${checkoutMin}</integer><key>Weekday</key><integer>3</integer></dict>
    <dict><key>Hour</key><integer>${checkoutHour}</integer><key>Minute</key><integer>${checkoutMin}</integer><key>Weekday</key><integer>4</integer></dict>
    <dict><key>Hour</key><integer>${checkoutHour}</integer><key>Minute</key><integer>${checkoutMin}</integer><key>Weekday</key><integer>5</integer></dict>
  </array>
  <key>StandardOutPath</key><string>${homeDir}/Library/Logs/odoo_auto_checkout.log</string>
  <key>StandardErrorPath</key><string>${homeDir}/Library/Logs/odoo_auto_checkout.err</string>
  <key>RunAtLoad</key><false/>
</dict>
</plist>
`;

    const launchAgentsDir = path.join(homeDir, 'Library', 'LaunchAgents');
    const checkinPlistPath = path.join(launchAgentsDir, 'com.odoo.auto-checkin.plist');
    const checkoutPlistPath = path.join(launchAgentsDir, 'com.odoo.auto-checkout.plist');

    // Create LaunchAgents directory if it doesn't exist
    if (!fs.existsSync(launchAgentsDir)) {
        fs.mkdirSync(launchAgentsDir, { recursive: true });
    }

    // Write plist files
    fs.writeFileSync(checkinPlistPath, checkinPlist);
    fs.writeFileSync(checkoutPlistPath, checkoutPlist);

    console.log('✓ Scheduler configuration files created');

    // Load launchd jobs
    try {
        execSync(`launchctl unload ${checkinPlistPath}`, { stdio: 'ignore' });
    } catch (e) {
        // Ignore if not loaded
    }
    try {
        execSync(`launchctl unload ${checkoutPlistPath}`, { stdio: 'ignore' });
    } catch (e) {
        // Ignore if not loaded
    }

    execSync(`launchctl load ${checkinPlistPath}`, { stdio: 'inherit' });
    execSync(`launchctl load ${checkoutPlistPath}`, { stdio: 'inherit' });

    console.log('✓ Scheduler installed successfully!');
    console.log(`\nScheduled times (Mon-Fri):`);
    console.log(`  Check-in:  ${checkinTime}`);
    console.log(`  Check-out: ${checkoutTime}`);
    console.log(`\nLogs location: ${homeDir}/Library/Logs/odoo_auto_*.log`);
}

setup().catch((error) => {
    console.error('Setup error:', error);
    rl.close();
    process.exit(1);
});

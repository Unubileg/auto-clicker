require('dotenv').config();

const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const os = require("os");

// Configuration
const BASE_URL = process.env.BASE_URL || "https://erp.tbsolutions.mn";
const DB_NAME = process.env.DB_NAME || "erp_production";
const MODEL = "hr.attendance.calendar";
const METHOD = process.env.METHOD || "check_in";
const RECORD_IDS = "[1]";
const TZ_NAME = process.env.TZ_NAME || "Asia/Ulaanbaatar";
const LOG_FILE = path.join(os.tmpdir(), "odoo_auto_checkin.log");
const LOCK_DIR = path.join(os.tmpdir(), "odoo_attendance_locks");
const HEADLESS = process.env.HEADLESS !== "0";

// Get credentials from environment variables
const ODOO_EMAIL = process.env.ODOO_EMAIL;
const ODOO_PASSWORD = process.env.ODOO_PASSWORD;

// Helper functions
function log(message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}\n`;
    console.log(logMessage.trim());
    fs.appendFileSync(LOG_FILE, logMessage);
}



function todayKey() {
    return new Date().toISOString().split("T")[0];
}

function lockPath() {
    return path.join(LOCK_DIR, `${METHOD}.${todayKey()}.lock`);
}

// Main function
async function main() {
    // Create lock directory
    if (!fs.existsSync(LOCK_DIR)) {
        fs.mkdirSync(LOCK_DIR, { recursive: true });
    }

    // Check if already done today
    if (fs.existsSync(lockPath())) {
        log(`SKIP: ${METHOD} already completed today`);
        return;
    }

    // Check credentials
    if (!ODOO_EMAIL || !ODOO_PASSWORD) {
        log("ERROR: ODOO_EMAIL and ODOO_PASSWORD must be set in .env file");
        process.exit(1);
    }

    log(`Starting ${METHOD} via Playwright API...`);

    // Launch browser with cookies support
    const browser = await chromium.launch({
        headless: HEADLESS,
        args: ["--no-sandbox"],
    });

    const context = await browser.newContext({
        userAgent:
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
    });

    const page = await context.newPage();

    try {
        // Step 1: Go to login page and get CSRF token
        log("📄 Step 1: Getting login page...");
        await page.goto(`${BASE_URL}/web/login`, { waitUntil: "networkidle" });

        // Extract CSRF token from the page
        const csrfToken = await page.evaluate(() => {
            const tokenInput = document.querySelector(
                'input[name="csrf_token"]',
            );
            return tokenInput ? tokenInput.value : null;
        });

        if (!csrfToken) {
            throw new Error("CSRF token not found on login page");
        }

        log(`CSRF token: ${csrfToken.substring(0, 20)}...`);

        // Step 2: Login via web form
        log("Step 2: Logging in...");

        const loginData = new URLSearchParams({
            csrf_token: csrfToken,
            login: ODOO_EMAIL,
            password: ODOO_PASSWORD,
        });

        const loginResponse = await page.request.post(`${BASE_URL}/web/login`, {
            data: loginData.toString(),
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                "User-Agent":
                    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                Origin: BASE_URL,
                Referer: `${BASE_URL}/web/login`,
            },
        });

        if (!loginResponse.ok()) {
            throw new Error(`Login failed: ${loginResponse.status()}`);
        }

        // Check if login was successful by looking for session_id in cookies
        const cookies = await page.context().cookies();
        const sessionCookie = cookies.find(
            (cookie) => cookie.name === "session_id",
        );

        if (!sessionCookie || !sessionCookie.value) {
            throw new Error("Login failed: no session cookie found");
        }

        log("Login successful");

        // Step 3: Call the check-in/out method via call_button API
        log(`Step 3: Calling ${METHOD}...`);

        const callPayload = {
            id: Date.now(),
            jsonrpc: "2.0",
            method: "call",
            params: {
                args: [JSON.parse(RECORD_IDS)],
                kwargs: {
                    context: {
                        lang: "mn_MN",
                        tz: TZ_NAME,
                    },
                },
                method: METHOD,
                model: MODEL,
            },
        };

        const headers = {
            "Content-Type": "application/json",
            "User-Agent":
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            Accept: "application/json, text/javascript, */*; q=0.01",
            "X-Requested-With": "XMLHttpRequest",
            Origin: BASE_URL,
            Referer: `${BASE_URL}/en_US/my/hr_attendance_calendar_sharing`,
            "X-CSRF-Token": csrfToken,
        };

        const callResponse = await page.request.post(
            `${BASE_URL}/web/dataset/call_button`,
            {
                data: JSON.stringify(callPayload),
                headers: headers,
            },
        );

        if (!callResponse.ok()) {
            throw new Error(`API call failed: ${callResponse.status()}`);
        }

        const callData = await callResponse.json();
        if (callData.error) {
            log(`API response: ${JSON.stringify(callData)}`);
            throw new Error(
                `API error: ${callData.error.message || callData.error.data?.message}`,
            );
        }

        log(`${METHOD} API call successful`);

        // Step 4: Verify by checking the calendar page (optional)
        log("🔍 Step 4: Verifying result...");

        let verified = false;
        try {
            await page.goto(
                `${BASE_URL}/en_US/my/hr_attendance_calendar_sharing`,
                {
                    waitUntil: "domcontentloaded",
                    timeout: 10000, // Shorter timeout
                },
            );

            // Wait for content to load
            await page.waitForTimeout(1000);

            verified = await page.evaluate((method) => {
                // Check if the opposite button is available (indicating successful state change)
                const oppositeMethod =
                    method === "check_in" ? "check_out" : "check_in";
                const buttons = document.querySelectorAll("button[name]");
                for (let button of buttons) {
                    if (button.getAttribute("name") === oppositeMethod) {
                        return true;
                    }
                }
                return false;
            }, METHOD);

            if (verified) {
                log(`VERIFIED: ${METHOD} successful!`);
            } else {
                log(`Could not verify ${METHOD} on UI, but API call succeeded`);
            }
        } catch (error) {
            log(
                `Verification failed (${error.message}), but API call succeeded`,
            );
        }

        // Create lock file
        fs.writeFileSync(lockPath(), new Date().toISOString());
        log(`Lock file created: ${lockPath()}`);
    } catch (error) {
        log(`ERROR: ${error.message}`);

        // Take screenshot on error
        try {
            const screenshotPath = path.join(os.tmpdir(), `odoo_error_${Date.now()}.png`);
            await page.screenshot({ path: screenshotPath });
            log(`Screenshot saved: ${screenshotPath}`);
        } catch (screenshotError) {
            log(`Could not save screenshot: ${screenshotError.message}`);
        }

        throw error;
    } finally {
        await browser.close();
    }

    log(`SUCCESS: ${METHOD} completed at ${new Date().toLocaleTimeString()}`);
}

// Run
main().catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
});

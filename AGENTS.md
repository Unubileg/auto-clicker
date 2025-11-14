# Agent Guidelines for Odoo Auto-Attendance

## Build/Lint/Test Commands
- **Setup**: `node setup.js` (interactive setup with .env creation)
- **Install**: `npm install && npx playwright install chromium`
- **Run check-in**: `npm run checkin` or `node auto-checkin.js`
- **Run check-out**: `npm run checkout` or `node auto-checkout.js`
- **No linting or testing framework configured**

## Environment Configuration
- All credentials stored in `.env` file (never commit this!)
- Use `.env.example` as template
- Required: `ODOO_EMAIL`, `ODOO_PASSWORD`
- Optional: `BASE_URL`, `TZ_NAME`, `HEADLESS`, etc.

## Code Style Guidelines

### Imports
- Use CommonJS `require()` for all imports
- Group imports by type: built-in Node.js modules first, then external libraries
- One import per line

### Formatting
- 4 spaces indentation
- Semicolons required
- Single quotes for strings
- No trailing commas
- Line length: ~100 characters max

### Naming Conventions
- `camelCase` for variables, functions, and methods
- `UPPER_CASE` for constants and environment variables
- `PascalCase` for constructor functions (if any)
- Descriptive, meaningful names preferred

### Types & Variables
- Use `const` for all declarations (no `let` or `var`)
- Prefer `const` destructuring for object properties
- Use template literals for string interpolation

### Error Handling
- Use try/catch blocks for synchronous errors
- Use `.catch()` for promise rejections
- Log errors with descriptive messages
- Exit process on fatal errors with `process.exit(1)`

### Async/Await
- Use async/await over promise chains
- Use `await` in try/catch blocks
- Handle timeouts appropriately

### Comments
- Use `//` for single-line comments
- Comment major sections and complex logic
- No JSDoc required for simple functions
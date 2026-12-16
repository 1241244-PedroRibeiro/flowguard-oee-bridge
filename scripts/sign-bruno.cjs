const { readFileSync } = require('node:fs');
const { createHmac } = require('node:crypto');
const { join } = require('node:path');
const secret = process.env.FLOWGUARD_WEBHOOK_SECRET;
if (!secret) { console.error('FLOWGUARD_WEBHOOK_SECRET is required'); process.exit(1); }
const request = readFileSync(join(__dirname, '../bruno/Bridge/02 Signed alert.bru'), 'utf8');
const body = request.match(/body:text \{\r?\n([\s\S]*?)\r?\n\}/)?.[1]?.trim();
if (!body) { console.error('Bruno body not found'); process.exit(1); }
console.log('sha256=' + createHmac('sha256', secret).update(body).digest('hex'));

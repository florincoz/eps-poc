const { existsSync, readFileSync } = require('node:fs');
const { parseEnv } = require('node:util');

const path = '/run/eps-config/runtime.env';
if (existsSync(path)) {
  for (const [key, value] of Object.entries(parseEnv(readFileSync(path, 'utf8')))) {
    if (!process.env[key]?.trim()) process.env[key] = value;
  }
}

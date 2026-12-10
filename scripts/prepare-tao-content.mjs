// Public builds use no modern translation until its distribution rights are verified.
// Keep a user-provided local file intact. Only create an empty fallback if absent.
import { existsSync, writeFileSync } from 'node:fs';
const path = new URL('../src/data/tao-translations.local.json', import.meta.url);
if (!existsSync(path)) writeFileSync(path, '[]\n', 'utf8');

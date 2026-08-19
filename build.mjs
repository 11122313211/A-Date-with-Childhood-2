// 与童年相约 · 构建脚本
// 用法: node build.mjs
// 将 index.html + style.css + script.js 内联为单文件 与童年相约.html（便于传播/离线分享）
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, 'index.html'), 'utf8');
const css  = readFileSync(join(here, 'style.css'), 'utf8');
const js   = readFileSync(join(here, 'script.js'), 'utf8');

const out = html
  .replace('<link rel="stylesheet" href="style.css">', `<style>\n${css}\n</style>`)
  .replace('<script src="script.js"></script>', `<script>\n${js}\n</script>`);

writeFileSync(join(here, '与童年相约.html'), out, 'utf8');
console.log(`已生成 与童年相约.html (${(out.length / 1024).toFixed(1)} KB)`);

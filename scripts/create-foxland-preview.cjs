// Optional offline handoff; the deployed app still needs no build step.
// Usage: node scripts/create-foxland-preview.cjs [output.html]
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.resolve(process.argv[2] || path.join(root, 'output/foxland-preview.html'));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const mime = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2' };
const assets = new Map();
function inlineAssets(text) {
  return text.replace(/assets\/[a-zA-Z0-9_./-]+\.(?:webp|jpe?g|woff2)/g, file => {
    if (!assets.has(file)) assets.set(file, `data:${mime[path.extname(file)]};base64,${fs.readFileSync(path.join(root, file)).toString('base64')}`);
    return assets.get(file);
  });
}
const examId = '2026-12-quiz2';
const index = JSON.parse(read('data/exams.json'));
index.exams = index.exams.filter(exam => exam.id === examId);
const data = { 'data/exams.json': index };
for (const name of ['vocabulary', 'spelling', 'grammar', 'reading', 'listening', 'game']) {
  data[`data/exams/${examId}/${name}.json`] = JSON.parse(read(`data/exams/${examId}/${name}.json`));
}
const scriptSafe = text => text.replace(/<\/script/gi, '<\\/script');
let source = read('app.js').replace(/loadAll\(\);\s*$/, '');
// File preview uses its own saved state, even if served beside the real app.
source = source.replaceAll('"cs-english-exam-', '"cs-english-exam-preview-');
const boot = `\nconst previewData = ${inlineAssets(JSON.stringify(data))};
fetchJSON = async function(file) {
  if (!(file in previewData)) throw new Error('Not included in this preview: ' + file);
  return JSON.parse(JSON.stringify(previewData[file]));
};
localStorage.setItem(EXAM_KEY, '${examId}');
loadAll();`;
let html = read('index.html')
  .replace(/<link rel="stylesheet"[^>]+>/, () => `<style>${inlineAssets(read('styles.css'))}</style>`)
  .replace(/<script src="app\.js[^>]*><\/script>/, () => `<script>${scriptSafe(inlineAssets(source) + boot)}</script>`)
  .replace('<title>English Review</title>', '<title>FoxLand · Play Preview</title>');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, html);
console.log(`Created ${output} (${Math.round(Buffer.byteLength(html) / 1024)} KB, ${assets.size} embedded assets)`);

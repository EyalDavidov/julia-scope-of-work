const { copyFileSync, mkdirSync } = require('node:fs');
mkdirSync('public', { recursive: true });
copyFileSync(require.resolve('pdfjs-dist/build/pdf.worker.min.mjs'), 'public/pdf.worker.min.mjs');

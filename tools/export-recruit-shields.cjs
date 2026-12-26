// Rasterize the five battlefield callouts with Sharp for the WebGL sprites.
const path = require('node:path');
const sharp = require('sharp');

const directory = path.resolve(__dirname, '../public/assets/ui/war-table/ui-icons');
const silhouette = 'M15 20 Q40 17 64 7 Q88 17 113 20 V62 Q113 95 64 120 Q15 95 15 62 Z';
const face = 'M20 24 Q43 21 64 13 Q85 21 108 24 V62 Q108 91 64 114 Q20 91 20 62 Z';

async function exportShield(number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 128 128">
    <path d="${silhouette}" fill="#b79054" stroke="#1b2b24" stroke-width="5" stroke-linejoin="round"/>
    <path d="${face}" fill="#193b30"/>
    <path d="M22 26 Q43 23 64 15 Q85 23 106 26" fill="none" stroke="#edd399" stroke-width="2"/>
    <path d="M64 99 l4 4 -4 5 -4-5z" fill="#cfa868"/>
    <text x="64" y="87" text-anchor="middle" font-family="Cambria,DejaVu Serif,serif"
          font-weight="bold" font-size="82" fill="#fff0ca">${number}</text>
  </svg>`;
  await sharp(Buffer.from(svg)).webp({ lossless: true }).toFile(path.join(directory, 'recruit-' + number + '.webp'));
}

Promise.all([1, 2, 3, 4, 5].map(exportShield)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});

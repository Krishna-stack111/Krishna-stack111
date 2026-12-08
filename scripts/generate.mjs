import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadProfileData } from './github-data.mjs';
import { buildHeroSvg } from './svg-hero.mjs';
import {
  buildAboutCardSvg,
  buildActivityCardSvg,
  buildProjectCardSvg,
  buildProjectsHeaderSvg,
} from './svg-cards.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT, 'assets');

function buildReadme(data) {
  const projects = data.projects.slice(0, 4);
  const row1 = projects.slice(0, 2);
  const row2 = projects.slice(2, 4);

  const renderProjectRow = (items, offset) =>
    items
      .map(
        (p, idx) =>
          `  <a href="${p.url}"><img src="./assets/project-${offset + idx + 1}.svg" width="49%" alt="${p.name}" /></a>`
      )
      .join('\n');

  return `<p align="center">
  <img src="./assets/hero-studio.svg" width="100%" alt="Pixel Studio — ${data.name}" />
</p>

The window shows the weather in ${data.location} right now. The monitor scrolls my latest commits; the shelf holds a book for each language I write.

[GitHub](https://github.com/${data.username})

<p align="center">
  <img src="./assets/about-card.svg" width="100%" alt="About ${data.name} and GitHub stats" />
</p>

<p align="center">
  <img src="./assets/projects-header.svg" width="100%" alt="Projects" />
</p>

<p align="center">
${renderProjectRow(row1, 0)}
</p>

${
  row2.length > 0
    ? `<p align="center">
${renderProjectRow(row2, 2)}
</p>
`
    : ''
}
<p align="center">
  <img src="./assets/activity-card.svg" width="100%" alt="Contribution activity and streaks" />
</p>

<sub>Pixel Studio · Auto-updated via GitHub Actions</sub>
`;
}

async function main() {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  const data = await loadProfileData();

  fs.writeFileSync(path.join(ASSETS_DIR, 'hero-studio.svg'), buildHeroSvg(data), 'utf8');
  fs.writeFileSync(path.join(ASSETS_DIR, 'about-card.svg'), buildAboutCardSvg(data), 'utf8');
  fs.writeFileSync(path.join(ASSETS_DIR, 'projects-header.svg'), buildProjectsHeaderSvg(), 'utf8');

  data.projects.slice(0, 4).forEach((proj, idx) => {
    fs.writeFileSync(
      path.join(ASSETS_DIR, `project-${idx + 1}.svg`),
      buildProjectCardSvg(proj),
      'utf8'
    );
  });

  fs.writeFileSync(path.join(ASSETS_DIR, 'activity-card.svg'), buildActivityCardSvg(data), 'utf8');
  fs.writeFileSync(path.join(ROOT, 'README.md'), buildReadme(data), 'utf8');

  console.log(`Generated Pixel Studio README & ${4 + Math.min(4, data.projects.length)} SVGs for ${data.username}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import sharp from 'sharp';
import { mkdir, stat } from 'node:fs/promises';
await mkdir('frontend/public/images', { recursive: true });
for (const [source, target, width] of [
  ['photo2.jpg', 'portrait.webp', 800],
  ['portfolio.jpg', 'portfolio.webp', 1000],
  ['Landing Page.png', 'landing-page.webp', 1000],
  ['calculator.png', 'calculator.webp', 1000],
] as const) {
  await sharp(source)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 84 })
    .toFile('frontend/public/images/' + target);
  console.log(
    source +
      ' ' +
      (await stat(source)).size +
      ' -> ' +
      (await stat('frontend/public/images/' + target)).size +
      ' bytes',
  );
}

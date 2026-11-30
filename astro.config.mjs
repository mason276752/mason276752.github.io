// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { imageCompare } from './src/lib/image-compare';

// https://astro.build/config
export default defineConfig({
  // User site: served from the domain root, so no `base`.
  site: 'https://mason276752.github.io',
  markdown: {
    // Light by default; global.css switches to the dark theme in dark mode.
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' } },
    // `<image-compare>` blocks in any Markdown: see src/lib/image-compare.ts.
    processor: satteri({ mdastPlugins: [imageCompare] }),
  },
});

import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const isSingle = process.env.SINGLE_FILE === '1';

function classicSingleFilePlugin() {
  return {
    name: 'classic-singlefile-script',
    closeBundle() {
      const htmlPath = path.resolve('dist-single/index.html');
      if (!fs.existsSync(htmlPath)) return;
      const html = fs.readFileSync(htmlPath, 'utf-8');
      const startIdx = html.indexOf('<script');
      const openEndIdx = html.indexOf('>', startIdx);
      const closeIdx = html.lastIndexOf('</script>');
      const bodyEndIdx = html.lastIndexOf('</body>');
      if (startIdx === -1 || openEndIdx === -1 || closeIdx === -1 || bodyEndIdx === -1) return;

      const jsCode = html.slice(openEndIdx + 1, closeIdx);
      const withoutScript = html.slice(0, startIdx) + html.slice(closeIdx + '</script>'.length);
      const newBodyEnd = withoutScript.lastIndexOf('</body>');
      const finalHtml =
        withoutScript.slice(0, newBodyEnd) +
        '<script>\n' +
        jsCode +
        '\n</script>\n' +
        withoutScript.slice(newBodyEnd);
      fs.writeFileSync(htmlPath, finalHtml, 'utf-8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: isSingle ? [viteSingleFile({ removeViteModuleLoader: true }), classicSingleFilePlugin()] : [],
  build: {
    target: 'es2020',
    modulePreload: isSingle ? false : { polyfill: true },
    assetsInlineLimit: isSingle ? 100000000 : 4096,
    outDir: isSingle ? 'dist-single' : 'dist',
    chunkSizeWarningLimit: 1200,
    rollupOptions: isSingle
      ? {
          output: {
            format: 'iife',
            inlineDynamicImports: true,
          },
        }
      : {},
  },
});

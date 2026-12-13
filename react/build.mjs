import { build } from 'esbuild'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const { outputFiles } = await build({
  entryPoints: ['App.jsx'],
  bundle: true,
  minify: true,
  write: false,
  outfile: 'dist/app.js',
})
let html = readFileSync('index.html', 'utf8')
for (const file of outputFiles) {
  const tag = file.path.endsWith('.css') ? 'style' : 'script'
  html = html.replace('</body>', () => '<' + tag + '>' + file.text + '</' + tag + '></body>')
}
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)

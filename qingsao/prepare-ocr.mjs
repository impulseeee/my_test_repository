// Copy only the two LSTM variants Tesseract.js chooses between on mobile.
// No OCR resources are fetched from a CDN at run time.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const output = fileURLToPath(new URL('./public/ocr/', import.meta.url))
const require = createRequire(import.meta.url)
const root = (name) => dirname(require.resolve(name + '/package.json'))
const tesseract = root('tesseract.js')
const core = root('tesseract.js-core')
await mkdir(output, { recursive: true })
const copy = (directory, name) => copyFile(join(directory, name), join(output, name))
await copy(join(tesseract, 'dist'), 'worker.min.js')
await copy(join(tesseract, 'dist'), 'worker.min.js.LICENSE.txt')
for (const variant of ['lstm', 'simd-lstm']) {
  await copy(core, 'tesseract-core-' + variant + '.wasm.js')
}
for (const lang of ['chi_sim', 'eng']) {
  await copy(join(root('@tesseract.js-data/' + lang), '4.0.0_best_int'), lang + '.traineddata.gz')
}

const apache = await readFile(join(core, 'LICENSE'), 'utf8')
const mit = await readFile(join(root('regenerator-runtime'), 'LICENSE'), 'utf8')
await writeFile(
  join(output, 'LICENSES.txt'),
  [
    'Tesseract.js and tesseract.js-core (Apache 2.0)\nhttps://github.com/naptha/tesseract.js\nhttps://github.com/naptha/tesseract.js-core',
    'Tesseract OCR trained data (Apache 2.0)\nhttps://github.com/tesseract-ocr/tessdata_fast',
    apache,
    '@tesseract.js-data/chi_sim and @tesseract.js-data/eng (MIT)\nhttps://github.com/naptha/tessdata\nBalearica and contributors',
    'See worker.min.js.LICENSE.txt for bundled worker notices.',
    mit,
  ].join('\n\n'),
)

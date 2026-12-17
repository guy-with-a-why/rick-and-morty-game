import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

export default defineConfig({
  build: { license: { fileName: 'THIRD-PARTY-NOTICES.md' } },
  plugins: [
    {
      name: 'social-preview-urls',
      apply: 'build',
      transformIndexHtml(html) {
        const site = process.env.SITE_URL
        if (!site) return html
        // Vite resolves the image placeholders to root-relative paths after this hook.
        const origin = new URL(site).origin
        return html.replace(/(?:property="og:(?:url|image)"|name="twitter:image") content="/g, `$&${origin}`)
      },
    },
    {
      // Cloudflare reads `_headers` and never serves it. Vite hashes every file in `assets/`.
      name: 'hosting-headers',
      apply: 'build',
      generateBundle() {
        const rules = ['/assets/*', '  Cache-Control: public, max-age=31536000, immutable']
        if (process.env.CROSS_ORIGIN_ISOLATED === '1')
          rules.push('/*', '  Cross-Origin-Opener-Policy: same-origin', '  Cross-Origin-Embedder-Policy: require-corp')
        this.emitFile({ type: 'asset', fileName: '_headers', source: rules.join('\n') + '\n' })
      },
    },
    {
      name: 'game-and-font-licenses',
      apply: 'build',
      generateBundle() {
        // Vite's dependency report covers bundled JS but skips CSS-only fonts.
        const notices = [
          'The Garage — original source code only. Artwork, models and third-party rights are excluded.',
          readFileSync('LICENSE', 'utf8'),
          ...['barlow-condensed', 'ibm-plex-mono'].map(name =>
            readFileSync(`node_modules/@fontsource/${name}/LICENSE`, 'utf8'),
          ),
        ]
        this.emitFile({ type: 'asset', fileName: 'LICENSE.txt', source: notices.join('\n\n') })
      },
    },
  ],
})

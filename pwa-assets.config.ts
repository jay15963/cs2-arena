import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

const BG = '#0A0B0F'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // o padrão tem fundo BRANCO: ficaria péssimo no tema escuro. Padding 0.32: os cantos de baixo do "A" ficam
    // dentro da zona segura (círculo de raio 40%) das máscaras circulares do Android.
    maskable: {
      ...minimal2023Preset.maskable,
      sizes: [192, 512],
      padding: 0.32,
      resizeOptions: { background: BG, fit: 'contain' },
    },
    apple: {
      ...minimal2023Preset.apple,
      padding: 0.15,
      resizeOptions: { background: BG, fit: 'contain' },
    },
  },
  images: ['public/logo.svg'],
})

import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// bil-lbx, weasel and obwat all come from npm, so node resolution finds them
// without help; the only alias is the app's own `@/`.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})

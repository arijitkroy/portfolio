import { defineConfig, loadEnv } from 'vite'
import { createRepositoryHandler } from './server/repository-catalogue.js'
import { createFileStore } from './server/local-catalogue-store.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'OPENROUTER_')
  const handle = createRepositoryHandler({
    apiKey: env.OPENROUTER_API_KEY,
    store: createFileStore('.cache/portfolio/catalogue-v1.json'),
  })
  function serveCatalogue(server) {
    server.middlewares.use('/api/repositories', handle)
  }
  return {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three-core', test: /[/\\]three[/\\]build[/\\]three\.core\.js$/ },
              { name: 'three-renderer', test: /[/\\]three[/\\]build[/\\]three\.module\.js$/ },
            ],
          },
        },
      },
    },
    plugins: [
      {
        name: 'local-repository-catalogue',
        configureServer: serveCatalogue,
        configurePreviewServer: serveCatalogue,
      },
    ],
  }
})

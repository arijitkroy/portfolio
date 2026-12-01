import { createRepositoryHandler } from '../server/repository-catalogue.js'

import { createBlobStore } from '../server/catalogue-store.js'

export default createRepositoryHandler({
  apiKey: process.env.OPENROUTER_API_KEY,
  store: process.env.BLOB_READ_WRITE_TOKEN
    ? createBlobStore(process.env.BLOB_READ_WRITE_TOKEN)
    : undefined,
})

import { get, put } from '@vercel/blob'

const pathname = 'portfolio/arijitkroy/catalogue-v1.json'

export function createBlobStore(token) {
  return {
    async read() {
      const result = await get(pathname, {
        access: 'private',
        token,
        useCache: false,
        abortSignal: AbortSignal.timeout(3000),
      })
      if (!result) return {}
      const etag = result.blob.etag
      try {
        return { snapshot: await new Response(result.stream).json(), etag }
      } catch (error) {
        if (error instanceof SyntaxError) return { etag }
        throw error
      }
    },
    async write(snapshot, etag) {
      await put(pathname, JSON.stringify(snapshot), {
        access: 'private',
        token,
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: Boolean(etag),
        ifMatch: etag,
        abortSignal: AbortSignal.timeout(3000),
      })
    },
  }
}

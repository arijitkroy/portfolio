# Arijit Kumar Roy | 3D portfolio

A Vite and Three.js portfolio with a Vercel Function for its repository catalogue. The computer is modelled in code and renders on interaction. Its image fallback, fonts, illustrations, and CV ship with the site.

Click the computer or focus it and press Enter to zoom into the CRT desktop. Its six disks open the portfolio sections inside the monitor. Choose Exit monitor or press Escape to return to the 3D view. The catalogue lists every public repository owned by arijitkroy, including forks and archived projects. Both views support combined filters for origin (original or fork), primary programming language, and type of work. A fork label reflects GitHub's fork flag. The feed does not infer upstream contributions.

## Local development

Use Node.js 24 and npm.

    npm ci
    npm run dev

## Repository categories

For local AI categorization, set `OPENROUTER_API_KEY` in `.env.local` and restart the dev server. The catalogue uses [NVIDIA Nemotron 3 Ultra (free)](https://openrouter.ai/nvidia/nemotron-3-ultra-550b-a55b:free) through OpenRouter. Both npm run dev and npm run preview serve /api/repositories locally.

The first request after the hourly cache expires checks GitHub for public repositories. OpenRouter receives only new projects and projects whose classification inputs changed (name, description excerpt, primary language, or topics). The server validates the model's categories and saves them alongside the catalogue. A failed classification uses GitHub metadata for the affected projects and retries on a later refresh. Billing errors use the hourly interval and other model failures use five minutes. If GitHub is unavailable, the server can serve its last saved catalogue.

Local development and preview save the JSON file at `.cache/portfolio/catalogue-v1.json`. On Vercel, open the project's **Storage** tab, create or connect a **private Vercel Blob** store, and enable it for the deployment environment. The connection supplies `BLOB_READ_WRITE_TOKEN`. Redeploy to activate it. The first catalogue request writes `portfolio/arijitkroy/catalogue-v1.json` in that store. Without the connection, the function uses its in-memory and CDN caches. [Vercel Blob private storage](https://vercel.com/docs/vercel-blob/private-storage)

## Production

    npm run build
    npm run preview

## Deploy to Vercel

Import the repository into Vercel and select the directory containing package.json as the project root. The included vercel.json configures the Vite build and dist output. Add `OPENROUTER_API_KEY` as a sensitive server-side environment variable for each deployment environment that should use topic grouping. Redeploy after changing it. Deploy the repository root so Vercel includes api/repositories.js. For a CLI deployment from this directory, run `npx vercel` to create a preview or `npx vercel --prod` to publish to production.

## Updating the portfolio

Edit index.html for the biography, projects, contact links, and education. Replace the Resume in public/assets/Arijit-Kumar-Roy-CV.pdf. The original portfolio is at https://github.com/arijitkroy/portfolio.

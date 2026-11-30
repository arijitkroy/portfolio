# Arijit Kumar Roy | 3D portfolio

A static portfolio built with Vite and Three.js. The computer is modelled in code and renders on interaction. Its image fallback, fonts, illustrations, and CV ship with the site.

Click the computer or focus it and press Enter to zoom into the CRT desktop. Its six disks open the portfolio sections inside the monitor. Choose Exit monitor or press Escape to return to the 3D view. The repositories section requests the six newest non-archived public repositories from GitHub on each page load. When GitHub is unavailable, the browser can show its last successful response.

## Local development

Use Node.js 24 and npm.

    npm ci
    npm run dev

## Production

    npm run build
    npm run preview

## Deploy to Vercel

Import the repository into Vercel and select the directory containing package.json as the project root. The included vercel.json configures the Vite build and dist output. No environment variables are required. For a CLI deployment from this directory, run `npx vercel` to create a preview or `npx vercel --prod` to publish to production.

## Updating the portfolio

Edit index.html for the biography, projects, contact links, and education. Replace the Resume in public/assets/Arijit-Kumar-Roy-CV.pdf. The original portfolio is at https://github.com/arijitkroy/portfolio.

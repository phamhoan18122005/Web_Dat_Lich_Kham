<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/4b5bd28f-0655-4874-b76b-34f034abd0ef

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Run with the MySQL backend

The clinic screens use the Express API for authentication and persistent clinic data. Configure the database and JWT values in `.env` (see [.env.example](.env.example)). The MySQL database must already contain the clinic schema from `server/sql/schema.sql`.

Apply the additional tables used for notifications, audit history, and reschedule requests:

```sh
npm run db:extend
```

Start the API and frontend in separate terminals:

```sh
npm run server:dev
npm run dev
```

The Vite server proxies `/api` to `http://localhost:4000`. Set `API_PROXY_TARGET` if the API runs elsewhere. The API reads `PORT`, `CORS_ORIGIN`, `DB_*`, and `JWT_*` from `.env`.

For a production build, run `npm run build` and then `npm run server:start`; Express serves the generated `dist` files and API from the same origin.

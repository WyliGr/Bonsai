<img src="assets/icon.svg" width="64" height="64" alt="Bonsai logo">

# Bonsai

A lightweight, self-hosted link-in-bio web application: a warm graphite page that lists one person's links in order, and an admin dashboard where the clicks per link are the figure that matters.

## Stack

- **Framework:** Astro 7 SSR (`output: 'server'` with `@astrojs/node` standalone)
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide Icons (`lucide`)
- **Database:** Native Node.js SQLite (`node:sqlite`, zero native compilation)
- **Drag & Drop:** `SortableJS`

## Features

- **Public Page (`/`):** Displays profile photo, name, bio, ordered link cards with Lucide icons, click tracking via `/go/[id]`, and dynamic OpenGraph tags (`og:title`, `og:description`, `og:image`, `og:type`).
- **Admin Dashboard (`/admin`):** Protected by single-user authentication (`/admin/login`) with `HttpOnly`, `SameSite=Lax` HMAC-signed session cookies.
- **Profile & Media Management:** Edit name/bio and upload a JPG, PNG, or WebP profile picture (validated via magic bytes and size limit; uploading a new photo deletes the previous file from disk automatically).
- **Link Management & Analytics:** Create, edit, delete, pick any Lucide icon, drag-and-drop reorder links with immediate SQLite persistence, and view per-link click counts.

## Quick Start (Local)

1. Copy the example environment file and configure your credentials:

   ```bash
   cp .env.example .env
   ```

2. Install dependencies and start the development server (Node.js 22.23+ / 24+):

   ```bash
   npm install
   npm run dev
   ```

3. For production locally:

   ```bash
   npm run build
   npm start
   ```

## Docker Deployment

1. Create `.env` from `.env.example` and set strong values for `ADMIN_USER`, `ADMIN_PASSWORD`, `SESSION_SECRET`, and `PUBLIC_SITE_URL`:

   ```bash
   cp .env.example .env
   ```

2. Build and start the container:

   ```bash
   docker compose up -d --build
   ```

Both the SQLite database (`bonsai.db`) and uploaded profile pictures (`uploads/`) are persisted in `./data` mounted to `/app/data`.

## Environment Variables

| Variable | Description | Default |
| --- | --- | --- |
| `ADMIN_USER` | Admin login username | *(required)* |
| `ADMIN_PASSWORD` | Admin login password | *(required)* |
| `SESSION_SECRET` | Secret key used to sign session cookies | *(required)* |
| `PUBLIC_SITE_URL` | Public base URL for absolute `og:image` / `og:url` tags | Request origin |
| `PORT` | HTTP server port | `4321` |
| `DATA_DIR` | Directory for SQLite database and uploaded avatars | `./data` |

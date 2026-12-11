<img src="assets/icon.svg" width="56" height="56" alt="Bonsai logo">

# Bonsai

A lightweight, self-hosted link-in-bio app with multiple custom-slug pages, per-page profiles, and built-in click analytics.

`Astro 7` · `Tailwind CSS v4` · `Node.js SQLite` · `Lucide` · `Docker`

![Bonsai public page](assets/screenshots/public-page.png)

## Features

- **Multiple Custom-Slug Pages** — Serve a default page at `/` and create independent pages at `/pers`, `/pro`, etc., each with its own avatar, bio, links, and OpenGraph tags.
- **Click Analytics** — Track clicks per link via `/go/[id]` and compare performance across each page.
- **Admin Dashboard (`/admin`)** — Drag-and-drop link reordering, Lucide icon search, slug management, and automatic disk cleanup when replacing or deleting avatars.
- **Zero External Database** — Powered by built-in `node:sqlite` with all data and uploads stored in `./data`.

## Screenshots

### Admin Dashboard

![Bonsai admin dashboard](assets/screenshots/admin-dashboard.png)

| Create custom-slug pages | Independent `/pro` page |
| :---: | :---: |
| ![New page modal](assets/screenshots/new-page-modal.png) | ![Public custom page](assets/screenshots/public-pro.png) |

## Quick Start

### Docker (Recommended)

```bash
cp .env.example .env
# Edit .env with your credentials and PUBLIC_SITE_URL
docker compose up -d --build
```

Open `/` for your public page and `/admin` to manage pages and links. Database and uploaded images persist in `./data`.

### Local (Node.js 22.23+ / 24+)

```bash
cp .env.example .env
npm install
npm run dev
```

For a local production build, run `npm run build` followed by `npm start`.

## Configuration

| Variable | Description | Default |
| --- | --- | --- |
| `ADMIN_USER` | Admin login username | *(required)* |
| `ADMIN_PASSWORD` | Admin login password | *(required)* |
| `SESSION_SECRET` | Secret key for signing session cookies | *(required)* |
| `PUBLIC_SITE_URL` | Base URL for `og:image` and `og:url` tags | Request origin |
| `PORT` | HTTP server port | `4321` |
| `DATA_DIR` | Directory for `bonsai.db` and `uploads/` | `./data` |

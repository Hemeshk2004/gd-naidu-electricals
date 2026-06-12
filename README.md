# GD Naidu Electricals

Desktop billing and inventory application for GD Naidu Electricals. It combines an Electron desktop shell, a React interface, and a local SQLite database.

## Features

- Dashboard with sales, invoice, customer, and stock summaries
- Product and inventory management
- Customer records and outstanding balance tracking
- Regular and consolidated monthly billing
- Invoice history, search, printing, and PDF generation
- Sales, customer due, and low-stock reports
- Local database backup and restore

## Tech Stack

- Electron
- React 19
- Vite
- SQLite with `better-sqlite3`
- jsPDF

## Requirements

- Node.js 20 or later
- npm
- Windows for building the configured NSIS installer

## Development

Install dependencies:

```bash
npm install
```

Start Vite and Electron together:

```bash
npm run dev
```

The development database is stored as `billing-dev.db` in Electron's user-data directory. On first launch, it is initialized from the tracked `billing.db` seed database.

## Build

Build the React renderer:

```bash
npm run build
```

Create the Windows installer:

```bash
npm run dist
```

The Electron package includes the renderer build, application code, database services, and the seed database.

## Data and Backups

Application data is stored locally in Electron's user-data directory, not in the repository. Use **Backup & Restore** inside the application to create or restore a database backup.

The root `billing.db` file is a seed database used only when initializing a new installation. Do not replace it with a production database containing customer or invoice records.

## Project Structure

```text
database/   SQLite setup and data services
electron/   Electron main process and preload bridge
public/     Static assets
src/        React application, pages, styles, and invoice utilities
```

## License

This project is private software developed for GD Naidu Electricals. All rights reserved.

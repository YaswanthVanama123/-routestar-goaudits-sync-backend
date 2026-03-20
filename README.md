# RouteStar to GoAudits Sync - Backend

Backend service to sync customer data from RouteStar to GoAudits using Playwright automation and MongoDB.

## Features

- Automated web scraping of RouteStar customer data
- MongoDB storage with sync tracking
- RESTful API for customer management
- Sync history tracking
- Error handling and retry logic

## Tech Stack

- Node.js + Express
- Playwright (Chromium automation)
- MongoDB + Mongoose
- dotenv for configuration

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables in `.env`:
```
PORT=5000
NODE_ENV=development

MONGODB_URI=mongodb://localhost:27017/routestar-goaudits-sync

ROUTESTAR_BASE_URL=https://emnrv.routestar.online
ROUTESTAR_USERNAME=your_username
ROUTESTAR_PASSWORD=your_password
ROUTESTAR_CUSTOMERS_URL=https://emnrv.routestar.online/web/customers/

GOAUDITS_API_URL=
GOAUDITS_API_KEY=
```

3. Start MongoDB:
```bash
mongod
```

4. Start the server:
```bash
npm run dev
```

## API Endpoints

### Customers

- `GET /api/customers` - Get all customers (supports filters: syncedToGoAudits, active, search)
- `GET /api/customers/stats` - Get customer statistics
- `GET /api/customers/:id` - Get single customer
- `POST /api/customers/sync` - Trigger RouteStar scrape and sync
- `PUT /api/customers/:id` - Update customer
- `DELETE /api/customers/:id` - Delete customer

### Sync History

- `GET /api/sync-history` - Get sync history (supports filters: syncType, limit)
- `GET /api/sync-history/:id` - Get single sync record

### Health Check

- `GET /health` - Server health check

## Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon
- `npm run sync` - Run one-time sync script

## Project Structure

```
backend/
├── src/
│   ├── config/
│   │   └── database.js           # MongoDB connection
│   ├── controllers/
│   │   └── customerController.js # Request handlers
│   ├── models/
│   │   ├── Customer.js           # Customer schema
│   │   └── SyncHistory.js        # Sync tracking schema
│   ├── routes/
│   │   ├── customerRoutes.js     # Customer endpoints
│   │   └── syncHistoryRoutes.js  # Sync history endpoints
│   ├── scripts/
│   │   └── syncCustomers.js      # CLI sync script
│   ├── services/
│   │   ├── customerService.js    # Business logic
│   │   └── routeStarScraper.js   # Playwright scraper
│   └── server.js                 # Express app
├── .env                          # Environment variables
├── .gitignore
├── package.json
└── README.md
```

## Workflow

1. **Scrape**: Playwright logs into RouteStar and scrapes customer table (all pages)
2. **Store**: Customer data saved to MongoDB with sync tracking fields
3. **Sync**: (Future) Customers synced to GoAudits as companies
4. **Track**: Sync history records track all operations

## Customer Data Model

```javascript
{
  routestarId: String,
  customerName: String,
  address: String,
  city: String,
  state: String,
  zip: String,
  phone: String,
  email: String,
  company: String,
  active: Boolean,
  paperless: Boolean,
  grouping: String,
  onRoute: String,
  created: Date,
  syncedToGoAudits: Boolean,
  goAuditsCompanyId: String,
  lastSyncedAt: Date,
  syncError: String
}
```

## Development

The scraper uses Playwright to:
1. Launch headless Chromium browser
2. Navigate to RouteStar login page
3. Authenticate with credentials
4. Navigate to customers page
5. Detect total pages from pagination
6. Loop through all pages
7. Extract customer data from HTML table
8. Close browser

Error handling includes:
- Network timeout handling
- Login failure detection
- Element not found handling
- Retry logic for transient failures

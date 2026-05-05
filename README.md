# MacroFree — Backend API

Node.js + Express + PostgreSQL backend for the MacroFree open-source macro tracker.

## Prerequisites

- Node.js 18+
- PostgreSQL 14+

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy env file and fill in values
cp .env.example .env

# 3. Create the database
createdb macrofree

# 4. Run migrations (creates all tables)
npm run migrate

# 5. Start development server
npm run dev
```

The API will be running at `http://localhost:3001`.

## Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Server port (default: 3001) |
| `DB_HOST` | Postgres host |
| `DB_PORT` | Postgres port |
| `DB_NAME` | Database name |
| `DB_USER` | Postgres user |
| `DB_PASSWORD` | Postgres password |
| `JWT_SECRET` | Secret key for signing JWTs — **change this** |
| `JWT_EXPIRES_IN` | Token expiry e.g. `7d`, `24h` |
| `USDA_API_KEY` | Free key from https://fdc.nal.usda.gov/api-guide.html |
| `CORS_ORIGINS` | Comma-separated allowed origins |

## API Endpoints

### Auth
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | No | Register new user |
| POST | `/auth/login` | No | Login, returns JWT |
| GET | `/auth/me` | Yes | Current user info |

### Foods
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/foods/search?q=chicken` | No | Search local DB + Open Food Facts + USDA |
| GET | `/foods/barcode/:barcode` | No | Barcode lookup (caches to local DB) |
| GET | `/foods/:id` | No | Get food by ID |
| POST | `/foods/contribute` | Yes | Submit a new community food entry |

### Logs
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/logs?date=2025-01-15` | Yes | Get day's meal log with totals |
| POST | `/logs` | Yes | Add food to log |
| DELETE | `/logs/:id` | Yes | Remove log entry |
| GET | `/logs/history?days=7` | Yes | Weekly/monthly macro summary |

### Profile
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/profile` | Yes | Get user profile + goals |
| PUT | `/profile/goals` | Yes | Update daily macro goals |

## Food Data Sources

1. **Open Food Facts** — Free, open-source database with 3M+ products. No API key needed.
2. **USDA FoodData Central** — US government nutritional database. Free API key required.
3. **User contributions** — Foods submitted by logged-in users, stored locally.

Barcode lookups are automatically cached in the local database to reduce external API calls.

## Deploying with Cloudflare Tunnel

```bash
# Build
npm run build

# Start production server
npm start

# In a separate terminal, expose it via Cloudflare tunnel
cloudflared tunnel --url http://localhost:3001
```

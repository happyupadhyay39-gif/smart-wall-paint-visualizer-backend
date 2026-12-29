# Smart Wall Paint Visualizer — Backend

Backend API foundation for the Smart Wall Paint Visualizer. This phase provides an Express server, health endpoint, security and CORS middleware, and optional MongoDB connection setup.

## Technology stack

- Node.js and Express
- MongoDB with Mongoose
- dotenv for environment configuration
- cors and Helmet for middleware
- nodemon for local development

## Folder structure

```text
src/
├── config/
│   └── db.js
├── controllers/
├── middleware/
├── models/
├── routes/
├── services/
├── utils/
└── server.js
```

The empty folders are reserved for later backend phases; no placeholder files are added.

## Installation

Install Node.js, then install project dependencies:

```bash
npm install
```

## Environment setup

Copy `.env.example` to `.env` and set values for your local environment:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=
JWT_SECRET=
CLIENT_URL=
```

`CLIENT_URL` may contain a comma-separated list of frontend origins. Until it is configured, CORS permits requests from any origin. Set `MONGODB_URI` to your MongoDB Atlas connection string when it is available; do not put credentials in `.env.example`.

## Run the server

Start with automatic restarts during development:

```bash
npm run dev
```

Start normally:

```bash
npm start
```

The API listens on port `5000` by default, or the port configured in `.env`. The server remains available if MongoDB is not configured or cannot be reached.

## Health check

Send a `GET` request to `http://localhost:5000/api/health`. A healthy server responds with:

```json
{
  "success": true,
  "message": "Smart Wall Paint Visualizer API is running",
  "status": "healthy"
}
```

## MongoDB configuration

Set `MONGODB_URI` in `.env` to the connection string from your MongoDB Atlas project. The server logs successful connections and reports connection failures without printing credentials. If `MONGODB_URI` is blank, the database connection is skipped and the API still starts.


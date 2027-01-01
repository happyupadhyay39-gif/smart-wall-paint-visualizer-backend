# Smart Wall Paint Visualizer — Backend

Backend API for the Smart Wall Paint Visualizer. It provides an Express server, JWT authentication, project management, Cloudinary room image storage, health and security middleware, CORS configuration, and MongoDB integration.

## Technology stack

- Node.js and Express
- MongoDB with Mongoose
- dotenv for environment configuration
- cors and Helmet for middleware
- nodemon for local development
- JSON Web Tokens (JWT) and bcrypt
- Cloudinary for room image storage
- Multer for multipart image uploads

## Folder structure

```text
src/
├── config/
│   ├── cloudinary.js
│   └── db.js
├── controllers/
│   ├── authController.js
│   └── projectController.js
├── middleware/
│   ├── authMiddleware.js
│   ├── roleMiddleware.js
│   └── uploadMiddleware.js
├── models/
│   ├── Design.js
│   ├── Project.js
│   └── User.js
├── routes/
│   ├── authRoutes.js
│   └── projectRoutes.js
├── services/
│   └── cloudinaryService.js
├── utils/
└── server.js
```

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
CLOUDINARY_URL=
```

`CLIENT_URL` may contain a comma-separated list of frontend origins. Until it is configured, CORS permits requests from any origin. Set `MONGODB_URI` to your MongoDB Atlas connection string; do not put credentials in `.env.example`.

- `PORT` — optional server port; defaults to `5000`
- `NODE_ENV` — application environment
- `MONGODB_URI` — MongoDB connection string; database connection is required for server startup
- `JWT_SECRET` — signing secret for JWT authentication
- `CLIENT_URL` — allowed frontend origin or comma-separated origin list
- `CLOUDINARY_URL` — Cloudinary account URL used for authenticated image uploads and downloads

## Run the server

Start with automatic restarts during development:

```bash
npm run dev
```

Start normally:

```bash
npm start
```

The API listens on port `5000` by default, or the port configured in `.env`. Startup exits if MongoDB is not configured or cannot be reached.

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

Set `MONGODB_URI` in `.env` to the connection string from your MongoDB Atlas project. The server logs successful connections and reports connection failures without printing credentials. When `MONGODB_URI` is blank or the connection fails, the server startup process exits instead of starting without MongoDB.

## Authentication

The API uses JWT bearer authentication. After a successful login, send the returned token as:

```http
Authorization: Bearer <token>
```

JWT tokens expire after one day. The authentication middleware verifies the token signature, looks up the referenced user, and attaches the user to `req.user`. Missing, invalid, or expired tokens receive `401`; deleted users also receive `401`.

Users have a `user` or `admin` role. The `user` role is the default, and `adminOnly` middleware restricts an endpoint to users with the `admin` role. Ownership checks keep project data isolated between users regardless of role.

### Authentication endpoints

| Method | Endpoint | Authentication | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | No | Registers a user |
| `POST` | `/api/auth/login` | No | Logs in and returns a JWT and user data |
| `GET` | `/api/auth/me` | Bearer token | Returns the authenticated session user |

Registration requires `name`, `email`, and `password`. Names must contain 2–100 characters, email addresses must be valid, passwords must be at least 8 characters and no more than 72 bytes, and passwords are stored with bcrypt hashing. Email addresses are normalized and must be unique.

Login verifies the email and password and returns a one-day JWT. `GET /api/auth/me` is the session verification endpoint and reports the current user's ID, name, email, and role.

## Projects

Project creation, listing, retrieval, and image retrieval require a valid JWT bearer token.

| Method | Endpoint | Authentication | Description |
| --- | --- | --- | --- |
| `POST` | `/api/projects` | Bearer token | Creates a project with an uploaded room image |
| `GET` | `/api/projects` | Bearer token | Lists projects owned by the authenticated user |
| `GET` | `/api/projects/:id` | Bearer token | Retrieves one owned project |
| `GET` | `/api/projects/:id/image` | Bearer token | Serves the owned project's stored room image |

### Project creation and image upload

Send `POST /api/projects` as `multipart/form-data` with an `image` file plus project fields:

- `name`: 2–100 characters
- `roomType`: `Living Room`, `Bedroom`, `Kitchen`, `Dining Room`, or `Other`; defaults to `Other`

Image uploads are restricted to:

- JPEG or PNG MIME type
- Maximum file size of 10 MB
- A valid JPEG or PNG file signature that matches the declared MIME type
- The `image` multipart field being present

Files are uploaded to Cloudinary in the `smart-wall-paint-visualizer/rooms` folder with authenticated Cloudinary delivery type. The project stores the Cloudinary public ID and image metadata (`filename`, MIME type, width, height, and size) in MongoDB. If project database validation fails after an upload, the uploaded Cloudinary image is cleaned up.

### Project access and secure image retrieval

Projects are filtered by `ownerId` for both individual retrieval and listing. A user can only list or retrieve projects owned by their authenticated account, and the secure image endpoint does the same ownership check before returning image data.

`GET /api/projects/:id/image` requires the project ID to be valid and the project to belong to the authenticated user. It does not redirect to or expose an unprotected public Cloudinary URL. The backend generates a short-lived authenticated Cloudinary private download URL, downloads the image server-side with a timeout and redirect protection, verifies the JPEG or PNG content type and file signature, and enforces a 10 MB response limit.

The image response is sent with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.


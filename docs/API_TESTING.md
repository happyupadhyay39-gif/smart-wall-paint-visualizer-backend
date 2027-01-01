# API Testing Guide

This guide describes the current Smart Wall Paint Visualizer backend API and how to test it with Postman or another HTTP client.

> **Expected vs. verified results:** Sections headed **Expected** describe behavior implemented in the current backend. This document does not report that any request was executed or that an environment-dependent test passed.

## 1. Local setup

### Prerequisites

- Node.js
- MongoDB
- A Cloudinary account URL

### Configure environment variables

Create `.env` from `.env.example`. Do not add real secrets to documentation or source control.

Required variable names:

- `MONGODB_URI`
- `JWT_SECRET`
- `CLOUDINARY_URL`

Optional variable names:

- `PORT` (defaults to `5000`)
- `NODE_ENV`
- `CLIENT_URL`

`CLIENT_URL` can contain a comma-separated list of allowed frontend origins. If it is empty, CORS allows requests from any origin.

Install dependencies and start the backend:

```bash
npm install
npm run dev
```

For a normal start:

```bash
npm start
```

MongoDB must connect successfully or server startup exits.

### Health check

Send:

```http
GET http://localhost:5000/api/health
```

**Expected:**

- Status: `200`
- Body:

```json
{
  "success": true,
  "message": "Smart Wall Paint Visualizer API is running",
  "status": "healthy"
}
```

The root endpoint is also available:

```http
GET http://localhost:5000/
```

**Expected:** `200` with:

```json
{
  "success": true,
  "message": "Smart Wall Paint Visualizer API"
}
```

An unknown route **is expected** to return `404`:

```json
{
  "success": false,
  "message": "Route not found"
}
```

## 2. Authentication testing

Use placeholder values:

```json
{
  "name": "<TEST_USER_NAME>",
  "email": "<TEST_USER_EMAIL>",
  "password": "<TEST_PASSWORD>"
}
```

Never use or document a real account password.

### Register

Send:

```http
POST http://localhost:5000/api/auth/register
Content-Type: application/json
```

Example body:

```json
{
  "name": "Test User",
  "email": "test-user@example.com",
  "password": "<PLACEHOLDER_PASSWORD>"
}
```

**Expected:**

- Missing name, email, or password: `400`
  - `{"success":false,"message":"Name, email, and password are required."}`
- Name shorter than 2 or longer than 100 characters: `400`
  - `{"success":false,"message":"Name must be between 2 and 100 characters."}`
- Invalid email format: `400`
  - `{"success":false,"message":"Please provide a valid email address."}`
- Password shorter than 8 characters or longer than 72 UTF-8 bytes: `400`
  - `{"success":false,"message":"Password must be at least 8 characters and no more than 72 bytes."}`
- Existing email: `409`
  - `{"success":false,"message":"An account with this email already exists."}`
- Successful registration: `201`
  - `success: true`
  - `message: "User registered successfully."`
  - `user` contains `id`, `name`, `email`, and `role`

Registration stores a bcrypt hash and defaults new users to the `user` role.

### Login

Send:

```http
POST http://localhost:5000/api/auth/login
Content-Type: application/json
```

Example body:

```json
{
  "email": "test-user@example.com",
  "password": "<PLACEHOLDER_PASSWORD>"
}
```

**Expected:**

- Missing email or password: `400`
  - `{"success":false,"message":"Email and password are required."}`
- Invalid email format: `400`
  - `{"success":false,"message":"Please provide a valid email address."}`
- Unknown email or incorrect password: `401`
  - `{"success":false,"message":"Invalid email or password."}`
- Successful login: `200`
  - `success: true`
  - `message: "Login successful."`
  - `token`
  - `user` contains `id`, `name`, `email`, and `role`

The JWT contains the user ID and expires after one day.

### Verify the session

Send:

```http
GET http://localhost:5000/api/auth/me
Authorization: Bearer <JWT_TOKEN>
```

**Expected:**

- Valid token: `200` with `success: true` and the current `user`
- Missing token: `401`
  - `{"success":false,"message":"Not authorized, no token provided."}`
- Invalid or expired token: `401`
  - `{"success":false,"message":"Not authorized, token failed."}`
- Token refers to a deleted user: `401`
  - `{"success":false,"message":"Not authorized, user no longer exists."}`

## 3. Configure the JWT in Postman

After login:

1. Copy the `token` value from the login response.
2. In a protected request, open the **Authorization** tab.
3. Select **Bearer Token**.
4. Paste the token into the token field.
5. Alternatively, set an environment variable such as `jwtToken` and use `Bearer {{jwtToken}}` in the **Authorization** header.

Do not place a real token in a committed collection or shared workspace. Do not include the `Bearer` prefix twice.

A valid header has this form:

```http
Authorization: Bearer <JWT_TOKEN>
```

The backend verifies the JWT signature and loads the current user from MongoDB before allowing protected requests.

## 4. Create a project

Send:

```http
POST http://localhost:5000/api/projects
Authorization: Bearer <JWT_TOKEN>
Content-Type: multipart/form-data
```

In Postman, select **Body** > **form-data** and add:

| Key | Type | Value |
| --- | --- | --- |
| `name` | Text | `Living Room Project` |
| `roomType` | Text | `Living Room` |
| `image` | File | A valid JPEG or PNG file |

Allowed `roomType` values are:

- `Living Room`
- `Bedroom`
- `Kitchen`
- `Dining Room`
- `Other`

If `roomType` is omitted, the implementation uses `Other`.

**Expected:**

- Missing or invalid bearer token: `401`
- Missing `name`: `400`
  - `{"success":false,"message":"Project name must be between 2 and 100 characters."}`
- Name outside 2–100 characters: `400`
  - `{"success":false,"message":"Project name must be between 2 and 100 characters."}`
- Invalid room type: `400`
  - `{"success":false,"message":"Please provide a valid room type."}`
- Missing valid image: `400`
  - `{"success":false,"message":"An image file is required."}`
  - or `{"success":false,"message":"A valid image file is required."}` depending on when multipart validation identifies the problem
- Cloudinary upload failure or incomplete upload response: `502`
  - `{"success":false,"message":"Image upload failed. Please try again."}`
- Successful project creation: `201`
  - `success: true`
  - `message: "Project created successfully."`
  - `project` contains the stored project and image metadata

Save `<PROJECT_ID>` from `project._id` for subsequent project requests.

## 5. List projects

Send:

```http
GET http://localhost:5000/api/projects
Authorization: Bearer <JWT_TOKEN>
```

**Expected:**

- Missing or invalid bearer token: `401`
- Valid token: `200`
- Response contains `success: true`, `count`, and `projects`
- Results are limited to projects owned by the authenticated user
- Results are sorted by `updatedAt` descending

An empty owned-project set returns `count: 0` and an empty `projects` array.

## 6. Retrieve one project

Send:

```http
GET http://localhost:5000/api/projects/<PROJECT_ID>
Authorization: Bearer <JWT_TOKEN>
```

Replace `<PROJECT_ID>` with a placeholder or a valid MongoDB ObjectId from project creation.

**Expected:**

- Missing or invalid bearer token: `401`
- Malformed or invalid project ID format: `400`
  - `{"success":false,"message":"Invalid project ID."}`
- Valid project ID owned by the authenticated user: `200`
- Valid project ID not owned by the authenticated user or nonexistent: `404`
  - `{"success":false,"message":"Project not found."}`

The ownership filter prevents project metadata from being returned across user accounts.

## 7. Secure project image retrieval

Send:

```http
GET http://localhost:5000/api/projects/<PROJECT_ID>/image
Authorization: Bearer <JWT_TOKEN>
```

**Expected:**

- Missing or invalid bearer token: `401`
- Malformed project ID: `400`
  - `{"success":false,"message":"Invalid project ID."}`
- Project not owned by the authenticated user or nonexistent: `404`
  - `{"success":false,"message":"Project not found."}`
- Successful image retrieval: `200`
- Response body: raw JPEG or PNG bytes
- `Content-Type`: `image/jpeg` or `image/png`
- `Cache-Control`: `private, no-store`
- `X-Content-Type-Options`: `nosniff`

The endpoint validates ownership before requesting the image. It generates a short-lived authenticated Cloudinary private download URL and does not return or redirect to an unprotected public URL. The backend also verifies that the upstream status is `200`, the MIME type matches project metadata, the response stays within 10 MB, and the received JPEG/PNG signature is valid.

Additional **expected** failure responses:

- Invalid or missing stored image metadata: `502`
  - `{"success":false,"message":"Unable to retrieve project image."}`
- Untrusted download URL or upstream download failure: `502`
  - `{"success":false,"message":"Unable to retrieve project image."}`
- Upstream download timeout: `504`
  - `{"success":false,"message":"Project image download timed out."}`

In Postman, use **Send and Download** or inspect response headers and byte content if the response viewer does not render the image.

## 8. Image upload validation test cases

### Valid JPEG

**Expected:** `201` with `Project created successfully.` if all project fields and authentication are valid.

### Valid PNG

**Expected:** `201` with `Project created successfully.` if all project fields and authentication are valid.

### Missing image field

Send the `name` and `roomType` fields but omit `image`.

**Expected:** `400`

```json
{
  "success": false,
  "message": "An image file is required."
}
```

### Wrong multipart field name

Upload the file under a name other than `image`, for example `photo`.

**Expected:** `400`

```json
{
  "success": false,
  "message": "An image file is required."
}
```

### Unsupported declared MIME type

Upload a GIF, BMP, WebP, PDF, or text file in the `image` field.

**Expected:** `415`

```json
{
  "success": false,
  "message": "Unsupported file type. Please upload a JPEG or PNG image."
}
```

### File with unsupported content

Use a file whose bytes are neither a valid JPEG nor a valid PNG signature while omitting a valid declared image MIME type.

**Expected:** `415`

```json
{
  "success": false,
  "message": "Unsupported image type. Please upload a valid JPEG or PNG image."
}
```

### Declared MIME type does not match content

Examples:

- Rename a PNG to `.jpg` but declare `image/jpeg`
- Rename a JPEG to `.png` but declare `image/png`
- Select a valid image file but let the client declare the wrong MIME type

**Expected:** `415`

```json
{
  "success": false,
  "message": "File content does not match the declared image type."
}
```

### File larger than 10 MB

Upload a valid or declared image larger than `10 * 1024 * 1024` bytes.

**Expected:** `413`

```json
{
  "success": false,
  "message": "Image file exceeds the 10 MB limit."
}
```

### Invalid multipart upload

If Multer reports another upload error before the specific cases above apply:

**Expected:** `400`

```json
{
  "success": false,
  "message": "Invalid file upload."
}
```

### Invalid project fields

- `name` shorter than 2 characters or longer than 100 characters: `400`
- Unknown `roomType`: `400`

These checks run before the Cloudinary upload.

## 9. Authentication and authorization test cases

### Missing bearer token

Call any protected endpoint without `Authorization`.

Protected endpoints include:

- `GET /api/auth/me`
- `GET /api/projects`
- `POST /api/projects`
- `GET /api/projects/<PROJECT_ID>`
- `GET /api/projects/<PROJECT_ID>/image`

**Expected:** `401`

```json
{
  "success": false,
  "message": "Not authorized, no token provided."
}
```

### Invalid or expired bearer token

**Expected:** `401`

```json
{
  "success": false,
  "message": "Not authorized, token failed."
}
```

### Deleted-user token

If a JWT was issued for a user that no longer exists:

**Expected:** `401`

```json
{
  "success": false,
  "message": "Not authorized, user no longer exists."
}
```

### Role-based authorization

The server includes:

```http
GET http://localhost:5000/api/test-admin
Authorization: Bearer <JWT_TOKEN>
```

**Expected:**

- Valid token for a user with role `admin`: `200`
  - `{"success":true,"message":"Admin route accessed successfully."}`
- Valid token for a user with role `user`: `403`
  - `{"success":false,"message":"Access denied. Admin privileges required."}`
- Missing or invalid token: `401` from the authentication middleware

The protected test endpoint:

```http
GET http://localhost:5000/api/test-protected
Authorization: Bearer <JWT_TOKEN>
```

**Expected:** `200` for a valid token.

## 10. Ownership isolation test cases

Use two placeholder accounts:

- Account A: `A_USER_TOKEN`
- Account B: `B_USER_TOKEN`
- Project created by Account A: `A_PROJECT_ID`
- Project created by Account B: `B_PROJECT_ID`

Do not use real credentials or real project IDs.

### Project list isolation

Call:

```http
GET /api/projects
Authorization: Bearer A_USER_TOKEN
```

**Expected:** only Account A projects are returned. Repeat with `B_USER_TOKEN` to verify that only Account B projects are returned.

### Individual project isolation

With `A_PROJECT_ID`:

- Account A **is expected** to receive `200`
- Account B **is expected** to receive `404`
  - `{"success":false,"message":"Project not found."}`

Repeat in the other direction with `B_PROJECT_ID`.

### Image isolation

With `A_PROJECT_ID`:

```http
GET /api/projects/A_PROJECT_ID/image
Authorization: Bearer B_USER_TOKEN
```

**Expected:** `404`

```json
{
  "success": false,
  "message": "Project not found."
}
```

Account A may receive `200` image bytes for its own project. Account B must not receive Account A's image bytes or metadata.

## 11. Postman environment variables

Use placeholders in a local or private Postman environment:

| Variable | Example placeholder |
| --- | --- |
| `baseUrl` | `http://localhost:5000` |
| `jwtToken` | `<JWT_TOKEN>` |
| `testUserEmail` | `<TEST_USER_EMAIL>` |
| `testPassword` | `<PLACEHOLDER_PASSWORD>` |
| `projectId` | `<PROJECT_ID>` |

Avoid storing real passwords or Cloudinary/MongoDB connection strings in Postman exports.

## 12. Result recording

For manual testing, record only:

- Request name
- Endpoint
- Expected status
- Actual status, if executed
- Actual response message, if executed
- Environment used
- Pass/fail result

Do not represent an implementation expectation as a verified test. The absence of this guide does not imply any test suite or test result exists.

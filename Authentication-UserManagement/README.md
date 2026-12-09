# UniMart Backend — Authentication & User Management

This folder is the **backend-only deliverable** for the Authentication and User Management responsibility. It is built for the UniMart frontend supplied with the project and follows the SRS: student registration, student/admin login, logout through client-side token removal, bcrypt password hashing, JWT authentication, role-based authorization, profile management and password reset.

## 1. What is included

- Student registration using name, USN, phone, email and password.
- Login for both students and the administrator.
- bcrypt password hashing (12 rounds by default).
- JWT access tokens and authenticated `/me` endpoints.
- Role-based protection for administrator-only user management APIs.
- Student profile update and authenticated password change.
- Forgot/reset password using a one-time, hashed, expiring reset token.
- Optional SMTP email delivery for password-reset links.
- Admin user directory: search, filter, pagination, view details, deactivate/reactivate student accounts.
- Input validation, duplicate email/USN checks, rate limiting, Helmet, CORS and centralized error handling.
- Admin seeding script. There is deliberately **no public admin registration endpoint**.

## 2. Folder structure

```text
UniMart-Backend/
├── src/
│   ├── config/db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   └── userController.js
│   ├── middleware/auth.js
│   ├── models/User.js
│   ├── routes/authRoutes.js
│   ├── routes/userRoutes.js
│   ├── scripts/seedAdmin.js
│   ├── services/emailService.js
│   ├── utils/
│   ├── app.js
│   └── server.js
├── tests/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## 3. Setup

Requirements: Node.js 18+ and MongoDB (local MongoDB or MongoDB Atlas).

1. Open this `UniMart-Backend` folder in VS Code.
2. Install packages:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env`.
4. Update `MONGODB_URI` with your local/Atlas connection string.
5. Set a long random `JWT_SECRET` (at least 32 characters). Never commit `.env`.
6. Set `CLIENT_ORIGIN` to the exact origin where the frontend is served. For VS Code Live Server this is commonly `http://127.0.0.1:5500` or `http://localhost:5500`.
7. Configure the initial administrator credentials in `.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`). Use a strong password of at least 12 characters.
8. Create the admin account once:
   ```bash
   npm run seed:admin
   ```
9. Start the API:
   ```bash
   npm run dev
   ```
   or `npm start`.
10. Check `http://localhost:5000/api/health`.

The API will not start if the JWT secret is missing/too short or MongoDB cannot connect.

## 4. Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | API port; default 5000 |
| `MONGODB_URI` | MongoDB connection string copied from Atlas Drivers (Node.js) |
| `MONGODB_DNS_SERVERS` | Optional DNS resolvers for Atlas SRV lookup; defaults to `8.8.8.8,1.1.1.1` |
| `MONGODB_SERVER_SELECTION_TIMEOUT_MS`, `MONGODB_CONNECT_TIMEOUT_MS` | MongoDB connection timeouts in milliseconds |
| `CLIENT_ORIGIN` | Comma-separated allowed frontend origins |
| `JWT_SECRET` | Secret used to sign JWTs; minimum 32 characters |
| `JWT_EXPIRES_IN` | Token lifetime; default `1d` |
| `JWT_ISSUER`, `JWT_AUDIENCE` | JWT validation constraints |
| `BCRYPT_SALT_ROUNDS` | Password hashing cost; default 12 |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial admin seed details |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Optional password-reset email settings |
| `PASSWORD_RESET_EXPIRES_MINUTES` | Reset link lifetime; default 15 minutes |
| `FRONTEND_RESET_URL` | Frontend page that will receive `token` and `email` query parameters |

If SMTP is not configured, the forgot-password endpoint returns a `developmentResetUrl` **only when `NODE_ENV` is not `production`**. Configure SMTP before production use. The reset link still requires a frontend reset page to collect the new password and call the reset API.


### MongoDB Atlas DNS troubleshooting (Windows)

If startup reports `querySrv ECONNREFUSED`, the computer/network DNS resolver is refusing the SRV lookup required by `mongodb+srv://`. This release configures Node.js to try Google and Cloudflare DNS resolvers using `MONGODB_DNS_SERVERS`. This can help only when the network allows DNS traffic to those resolvers.

1. Copy the complete URI from Atlas → Database → Connect → Drivers → Node.js. Keep the hostname exactly as Atlas supplies it.
2. Put it in `.env` as `MONGODB_URI=...`; do not add quotes. Replace the username/password placeholders and URL-encode special characters in the password.
3. In Atlas → Security → Network Access, allow the public IP of the computer running this backend.
4. In PowerShell, test the SRV record (replace the hostname with the one in your URI):
   ```powershell
   nslookup -type=SRV _mongodb._tcp.<cluster-host> 8.8.8.8
   ```
5. If this still fails, the network may block external DNS. Try a different network/mobile hotspot or configure Windows DNS to `8.8.8.8` / `1.1.1.1`, then run `ipconfig /flushdns`.

Changing application code cannot bypass a network that blocks DNS. If Atlas supplies a standard (non-SRV) connection string option, it can be used instead, but copy the exact host list and options from Atlas; do not invent hostnames.

## 5. API reference

Base URL: `http://localhost:5000/api`

All successful responses use `success: true`. Errors use `success: false` and a readable `message`.

### Authentication

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register student |
| POST | `/auth/login` | Public | Student/admin login |
| GET | `/auth/me` | Bearer JWT | Get current user |
| PATCH | `/auth/me` | Bearer JWT | Update own profile |
| PATCH | `/auth/change-password` | Bearer JWT | Change password |
| POST | `/auth/forgot-password` | Public | Request reset link |
| POST | `/auth/reset-password` | Public | Set new password with reset token |

#### Register
`POST /api/auth/register`
```json
{
  "name": "Student Name",
  "usn": "4MW23AI001",
  "phone": "9876543210",
  "email": "student@example.com",
  "password": "AtLeast8Characters"
}
```
Returns `201`, `{ success, message, token, user }`. Registration always creates a `student`; a client cannot choose or submit an admin role.

#### Login
`POST /api/auth/login`
```json
{ "email": "student@example.com", "password": "AtLeast8Characters" }
```
Returns `{ success, message, token, user }`. The frontend should store the token securely for the session and send it as `Authorization: Bearer <token>` on protected requests. Do not store passwords or JWTs in a publicly accessible source file.

#### Get current user
`GET /api/auth/me`
Header: `Authorization: Bearer <token>`

#### Update own profile
`PATCH /api/auth/me`
```json
{ "name": "Updated Name", "usn": "4MW23AI001", "phone": "9876543210" }
```
Only `name`, `usn` and `phone` can be changed. Email and role are not editable through this endpoint.

#### Change password
`PATCH /api/auth/change-password`
```json
{ "currentPassword": "OldPassword123", "newPassword": "NewPassword123" }
```
The new password must be 8–72 characters. Existing JWTs are invalidated by the password-change timestamp; log in again.

#### Forgot password
`POST /api/auth/forgot-password`
```json
{ "email": "student@example.com" }
```
The response does not disclose whether an account exists. With SMTP configured, a reset link is emailed. In development without SMTP, a `developmentResetUrl` is returned for testing.

#### Reset password
`POST /api/auth/reset-password`
```json
{
  "email": "student@example.com",
  "token": "raw-token-from-reset-link",
  "newPassword": "NewPassword123"
}
```
The token is single-use and expires after the configured time.

### Admin user management

Every endpoint below requires a valid JWT for a user whose database role is `admin`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/users` | List/search/filter users with pagination |
| GET | `/users/:id` | View one user's details |
| PATCH | `/users/:id` | Update student name/phone or activate/deactivate account |

List query examples:
- `/api/users?page=1&limit=20`
- `/api/users?q=shraddha`
- `/api/users?role=student&status=active`
- `/api/users?status=inactive`

Update example:
```json
{ "isActive": false }
```
Administrator accounts cannot be modified through this user-management API. User records are deactivated rather than hard-deleted so historical orders can continue to reference their owner.

## 6. Frontend integration notes (important)

The supplied frontend currently uses LocalStorage (`U()`, `S('users', ...)`, `S('session', ...)`) as a prototype stand-in. This backend does not silently change the frontend. To connect it, replace those local-auth calls with `fetch()` requests to the endpoints above.

The current frontend's form field is named `pw`; the API expects the JSON property `password`. Map it when sending requests:

```js
const payload = {
  name: form.querySelector('[name=name]').value.trim(),
  usn: form.querySelector('[name=usn]').value.trim(),
  phone: form.querySelector('[name=phone]').value.trim(),
  email: form.querySelector('[name=email]').value.trim(),
  password: form.querySelector('[name=pw]').value
};
```

On successful registration/login, the API returns `token` and `user`. Keep the token and user in the frontend session state; send the bearer token for `/auth/me`, `/auth/change-password`, and `/users/*`. Route to the admin area only when the returned `user.role === 'admin'`; otherwise route to the student area. The backend is the authority for role checks—hiding admin buttons in JavaScript is not security.

For profile edits, call `PATCH /auth/me`; for password changes call `PATCH /auth/change-password`. The current frontend's password-reset modal directly changes a LocalStorage password and must be replaced with the forgot/reset API flow. A small reset-password page is needed to read `token` and `email` from the emailed URL, collect a new password, and call `POST /auth/reset-password`.

The current prototype has a hard-coded administrator credential in `js/shared/data.js`. Remove that demo credential and its LocalStorage user initialization once the backend is connected. The real admin account is created by `npm run seed:admin` and stored in MongoDB with a bcrypt hash.

The frontend currently asks for a minimum of 6 password characters; the backend enforces 8 characters for stronger security. Update the frontend validation text to 8 characters when integrating.

## 7. Security and ownership boundaries

- Never expose `.env`, database credentials, SMTP credentials or JWT secret in frontend code/GitHub.
- Never accept `role: "admin"` from public registration.
- Never trust a role supplied by the browser; middleware reads the role from MongoDB.
- Never store plain-text passwords. Password hashes are excluded from normal user queries and JSON output.
- Password reset tokens are stored only as SHA-256 hashes and are single-use.
- Use HTTPS in production and configure exact trusted frontend origins.
- Configure SMTP for production password resets; do not use the development reset URL in production.
- This module intentionally does not implement product, cart, order, inventory, payment or invoice APIs; those belong to the other backend responsibilities.

## 8. Quick Postman test order

1. `GET /api/health`
2. `POST /api/auth/register`
3. `POST /api/auth/login` using the registered student credentials.
4. Copy the returned token; test `GET /api/auth/me` with a Bearer token.
5. Test `PATCH /api/auth/me` and `PATCH /api/auth/change-password`.
6. Seed the admin, log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, and test `GET /api/users`.
7. Test deactivation with `PATCH /api/users/:id` and `{ "isActive": false }`; confirm that the deactivated student cannot log in.
8. Test forgot/reset password in development or with SMTP configured.

## 9. Notes

This is the authentication and user-management backend slice, not the entire UniMart backend. It is designed to be merged into the team's shared backend later. Keep the route prefixes and `User` model field names stable when coordinating with the other backend members, especially before the order module stores a user reference.

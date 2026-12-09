# Uni Mart — Purple & White Frontend

A frontend-only college stationery ordering prototype built with the technologies specified in the SRS.

## Technology stack
- HTML5
- CSS3
- JavaScript (vanilla)
- Bootstrap 5.3.3
- Browser localStorage for prototype data

## Run locally
1. Extract the project folder.
2. Open `index.html` with VS Code Live Server, or serve the folder with any local static web server.
3. Use the Sign in page to log in. The prototype's administrator account is configured in `js/shared/data.js`.

## Folder structure
- `index.html` — app entry point and shared modals
- `css/style.css` — purple-and-white theme and responsive layouts
- `images/` — stationery images
- `js/shared/` — common data, authentication, cart/order helpers, navigation
- `js/user/` — student-facing pages
- `js/admin/` — admin pages and stock-management functions

## Design refresh
The refreshed UI uses a more polished purple-and-white campus-store style, softer lavender surfaces, improved spacing and typography, responsive product cards, floating bottom navigation, cleaner forms/tables, and a dedicated admin workspace header with inventory/order summary cards.

## Important
This is a frontend prototype only. Authentication and application data are handled in the browser for demonstration and are not secure for production. The Node.js/Express backend, MongoDB Atlas, and an automatic payment gateway are not connected. For online UPI payments, the administrator uploads a QR image under Admin → Payment QR. Students scan it, complete payment in their UPI app, and enter the transaction ID before placing the order. The entered transaction ID is stored with the order and shown on invoices and order records. Admins must verify payments manually; this frontend does not verify UPI transactions automatically. Implement authentication and role permissions on the server before deployment.

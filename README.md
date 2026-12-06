-> FinSmart – Personal Finance Management System

FinSmart is a personal finance management web application designed to help users manage their finances efficiently. It allows users to track income, monitor expenses, manage transactions, and understand their financial activities through a simple and user-friendly interface.

-> Features

- User Authentication and Login
- Personal Finance Dashboard
- Income Tracking
- Expense Management
- Transaction History
- Financial Summary
- REST API Integration
- Backend API Testing using Postman
- Responsive User Interface

-> Tech Stack

Frontend

- HTML
- CSS
- JavaScript

Backend

- Node.js
- Express.js

Database

- MongoDB

API Testing

- Postman

Deployment

- Render

-> Project Structure

FinSmart/
├── frontend/
├── backend/
├── README.md
└── package.json

-> API Testing

The backend REST APIs are tested using Postman to verify their functionality and response handling.

Testing includes:

- GET – Retrieve financial data
- POST – Create new records
- PUT – Update existing records
- DELETE – Remove records
- HTTP status code verification
- JSON response validation

-> Installation and Setup

1. Clone the Repository

git clone YOUR_GITHUB_REPOSITORY_URL

2. Navigate to the Project

cd FinSmart

3. Install Backend Dependencies

cd backend
npm install

4. Configure Environment Variables

Create a ".env" file and configure your MongoDB connection string and required environment variables.

5. Start the Backend

npm start

6. Run the Frontend

Open the frontend using your preferred local development server.

->API Testing with Postman

The APIs are tested using Postman to ensure successful communication between the frontend and backend.

Example endpoint:

GET /api/transactions

Expected result: A successful HTTP response containing transaction data in JSON format.
-> Project Objective

The main objective of FinSmart is to provide an easy and efficient way to monitor personal finances, organize transactions, and gain better control over income and expenses.

->Future Enhancements

- Budget Planning
- Financial Analytics and Charts
- Monthly Expense Reports
- Savings Goals
- Notifications and Alerts

-> Author

Your Name

GitHub: geethacharan56

📄 License

This project is developed for educational and personal portfolio purposes.
# FINSMART – static (GitHub Pages) edition

Pure HTML/CSS/JS. No Node, no MongoDB, no build step, no `node_modules`.
# NETLIFY _ LIVELINK _ https://finsmart-geethu.netlify.app/
## Files
| File | Purpose |
|---|---|
| `index.html` | Landing page |
| `app.html` | Login/register + the app |
| `app.js` | UI logic (unchanged apart from the `api()` function) |
| `local-api.js` | Replaces the old Express/MongoDB backend – same API, stores data in the browser |
| `style.css` | Styles |
| `.nojekyll` | Tells GitHub Pages to serve files as-is |

## Deploy
1. Create a GitHub repo and upload **the contents of this folder** to the repo root (so `index.html` is at the top level).
2. Repo → **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.
3. After ~1 minute the site is live at `https://<username>.github.io/<repo>/`.

## How data works (important)
- Accounts and records are saved in the visitor's **browser localStorage** – private to that browser/device.
- Nothing is sent to a server, so there is no sync between devices, and clearing site data deletes it.
- Passwords are salted + hashed (PBKDF2-SHA256) but this is still client-side only; do not treat it as bank-grade security.
- Needs HTTPS (GitHub Pages provides it) or `localhost` for the WebCrypto API.

## Run locally
Any static server works: `python3 -m http.server 8000` then open http://localhost:8000
<img width="1911" height="970" alt="Screenshot 2026-12-06 123809" src="https://github.com/user-attachments/assets/485ade15-4dde-459d-9a53-eb94559e8912" />
<img width="1919" height="980" alt="Screenshot 2026-12-06 124641" src="https://github.com/user-attachments/assets/5c5d6fc5-173d-46b3-9dd8-18c58ec23a69" />

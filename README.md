# Arise Global Homes

> **Find • Connect • Move Forward** — *Together, We Build a Better Living!*

## Architecture

- **Frontend (`frontend/`):** Plain HTML, CSS, and Vanilla JavaScript ready for **GitHub Pages** static hosting:
  - Device geolocation detection (`navigator.geolocation`) with nearest-city matching and manual Country & City/Region fallback.
  - Verified property listings filtered by detected/selected area, Rent/Sale type, budget, search, and wishlist.
  - Login / Sign-Up **Pop-Up Modal** supporting **Property Owner** and **Tenant / Buyer** roles with **Gmail OTP** or **Phone OTP** verification.
- **Backend (`backend/`):** Express 5 + Node.js REST API (`jose` JWTs, salted SHA-256 OTP verification, rate limiting, CORS, `HttpOnly` cookies, and Bearer token support for a future mobile app).

## Run Locally

```powershell
npm.cmd start
```

Then open `http://localhost:4000` in your browser.

## Host Frontend on GitHub Pages

1. Push this repository to GitHub (`main` branch).
2. In your GitHub repo, go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy-pages.yml`) automatically deploys the `frontend/` folder to GitHub Pages.
4. When you later deploy the `backend/` API (e.g., on Render, Railway, or Fly.io), set `API_BASE_URL` in `frontend/js/config.js` to your live backend URL.

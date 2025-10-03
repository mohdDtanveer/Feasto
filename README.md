# Feasto

Feasto is a MERN-based food delivery platform with three apps that work together:

- `frontend/` – customer storefront with cart, orders, and Razorpay checkout.
- `backend/` – Node/Express API (MongoDB, JWT auth, Razorpay, Cloudinary).
- `admin/` – React dashboard for menu and order management.

## Tech Stack
React • Vite • React Router • React Toastify • Node.js • Express • MongoDB • Razorpay • Cloudinary • Multer • JWT • Bcrypt

## Quick Start
```bash
git clone <repo>
cd tomato_food_delivery_app-main
npm install --prefix backend
npm install --prefix frontend
npm install --prefix admin
```

Start each app in its own terminal:
```bash
cd backend   && npm run server
cd frontend  && npm run dev
cd admin     && npm run dev
```

## Environment Notes
- Backend requires `MONGODB_URI`, `JWT_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (see `.env.example`).
- Frontend/Admin expect `VITE_USE_LOCAL_API` toggles and backend URLs.
- Optional: `CLOUDINARY_*` keys enable hosted image uploads; `npm run migrate:images` moves legacy files.

## Useful Tips
- Currency defaults to INR; adjust with the `CURRENCY` env.
- Payments store a temporary record in `sessionStorage` for post-checkout verification.
- Run `npm run build` inside `frontend/` to create a production bundle.

Happy shipping! 🎉

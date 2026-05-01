# frontend

Next.js dashboard for the Issue Intake API.

## Dev

```bash
npm install
npm run dev   # http://localhost:3001
```

Backend must be running on `http://localhost:3000`.

## Env

Copy `.env.example` to `.env.local`:

- `NEXT_PUBLIC_API_URL` — base URL of the backend API. Default: `http://localhost:3000/api`.

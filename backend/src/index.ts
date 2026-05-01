import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import issuesRouter from './routes/issues';
import { errorHandler, notFound } from './middleware/error';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:3001" }));
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api/issues', issuesRouter);

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

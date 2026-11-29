import 'dotenv/config';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { connectDb } from './db';
import { authRouter } from './routes/auth';
import { catalogRouter } from './routes/catalog';
import { contactRouter } from './routes/contact';
import { engageRouter } from './routes/engage';
import { genresRouter } from './routes/genres';
import { meRouter } from './routes/me';
import { paymentsRouter } from './routes/payments';
import { settingsRouter } from './routes/settings';
import { reviewRouter } from './routes/review';
import { submissionsRouter } from './routes/submissions';
import { usersRouter } from './routes/users';
import { worksRouter } from './routes/works';
import { langMiddleware, msg } from './lib/i18n';

const app = express();
const PORT = process.env.PORT || 5000;

// Izinkan akses & cookie dari domain frontend Vercel Anda
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
}));

// Pastikan database terhubung setiap kali serverless function dipanggil
app.use(async (_req: Request, _res: Response, next: NextFunction) => {
    try {
        await connectDb();
        next();
    } catch (error) {
        next(error);
    }
});

// From here on, every answer uses the language of the request (the `lang` cookie): see lib/i18n.ts.
app.use(langMiddleware);

app.use('/api/submissions', express.json({ limit: '400kb' }), submissionsRouter);
app.use('/api/catalog', express.json({ limit: '400kb' }), catalogRouter);
app.use(express.json({ limit: '100kb' }));

app.get('/', (req: Request, res: Response) => {
    res.json({ message: msg('server.the-new-litera-backend-server') });
});

app.get('/health', (req: Request, res: Response) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({ database: connected ? 'connected' : 'disconnected' });
});

app.use('/api/works', worksRouter);
app.use('/api/works', engageRouter);
app.use('/api/auth', authRouter);
app.use('/api/contact', contactRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/genres', genresRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/me', meRouter);
app.use('/api/review', reviewRouter);
app.use('/api/users', usersRouter);

app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
    const status = (error as { status?: number }).status;
    if (status === 413) return void res.status(413).json({ message: msg('server.the-request-is-too-large') });
    if (status && status >= 400 && status < 500) return void res.status(status).json({ message: msg('common.the-request-is-not-valid') });
    console.error(error);
    res.status(500).json({ message: msg('server.something-went-wrong-on-the') });
});

// Jalankan app.listen hanya saat development di laptop lokal
if (process.env.NODE_ENV !== 'production') {
    connectDb()
        .then(() => {
            app.listen(PORT, () => {
                console.log(`Server aktif di http://localhost:${PORT}`);
            });
        })
        .catch((error: unknown) => {
            console.error('Gagal terhubung ke MongoDB:', error instanceof Error ? error.message : error);
            process.exit(1);
        });
}

export default app;

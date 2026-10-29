import express, { Request, Response } from 'express';

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware untuk membaca JSON
app.use(express.json());

// Rute Dasar (Root Route)
app.get('/', (req: Request, res: Response) => {
    res.json({ message: 'Server backend New_Litera berjalan lancar!' });
});

// Menjalankan Server
app.listen(PORT, () => {
    console.log(`Server aktif di http://localhost:${PORT}`);
});

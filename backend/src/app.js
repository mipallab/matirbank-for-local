import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

// Route imports
import authRoutes from './routes/auth.routes.js';
import bankRoutes from './routes/bank.routes.js';
import aiRoutes from './routes/ai.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import userRoutes from './routes/user.routes.js';
import collectionRoutes from './routes/collection.routes.js';
import { tlRouter, adminRouter } from './routes/handover.routes.js';
import settlementRoutes from './routes/settlement.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Middleware
app.use(cors({
  origin: '*', // For local dev, simplify CORS, adjust in production
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve local uploaded files statically
// Since server.js is in /backend, app.js is in /backend/src, the uploads folder is in /backend/uploads.
const uploadsPath = path.join(__dirname, '../uploads');
app.use('/uploads', express.static(uploadsPath));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/banks', bankRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/users', userRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/team-leader', tlRouter);
app.use('/api/admin', adminRouter);
app.use('/api/settlement', settlementRoutes);

// Root route
app.get('/', (req, res) => {
  res.json({ message: 'Matir Bank Monoharadi Pre-Sale API is running...' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'An unexpected server error occurred',
  });
});

export default app;

import http from 'http';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import app from './src/app.js';
import User from './src/models/User.js';
import { scheduleCronJob, schedule3HourlyReminders } from './src/tasks/notification.task.js';
import { initSocket } from './src/config/socket.js';

// Load Env variables
dotenv.config();

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/matir-bank';

/**
 * Creates default admin user if database is empty
 */
const seedDefaultAdmin = async () => {
  try {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      const adminEmail = process.env.ADMIN_EMAIL || 'admin@matirbank.org';
      const adminPassword = process.env.ADMIN_PASSWORD || 'AdminPass123!';
      const adminPhone = process.env.ADMIN_PHONE || '+8801700000000';
      const adminName = process.env.ADMIN_NAME || 'Monoharadi Admin';

      console.log(`[BOOT] Database is empty. Seeding default admin user: ${adminEmail}`);

      await User.create({
        name: adminName,
        email: adminEmail,
        phone: adminPhone,
        passwordHash: adminPassword, // Will be hashed by pre-save hook
        role: 'team_leader_head',
        teamLeaderId: null,
      });

      console.log('[BOOT] Default admin user seeded successfully.');
    } else {
      console.log('[BOOT] Users exist in database. Skipping default admin seed.');
    }
  } catch (error) {
    console.error('[BOOT] Error seeding default admin user:', error);
  }
};

// Create HTTP server wrapping Express app
const server = http.createServer(app);

// Initialize Socket.IO
initSocket(server);

// Database Connection
mongoose
  .connect(MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB successfully.');
    
    // Seed default admin
    await seedDefaultAdmin();

    // Start Cron tasks
    scheduleCronJob();
    schedule3HourlyReminders();

    // Start listening on http.Server
    server.listen(PORT, () => {
      console.log(`Server is listening on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode.`);
    });
  })
  .catch((err) => {
    console.error('Database connection error:', err);
    process.exit(1);
  });

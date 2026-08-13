import dotenv from 'dotenv';
dotenv.config();

export const SETTLEMENT_DEADLINE_DAYS = parseInt(process.env.SETTLEMENT_DEADLINE_DAYS || '10', 10);
export const REMINDER_INTERVAL_HOURS = parseInt(process.env.REMINDER_INTERVAL_HOURS || '3', 10);

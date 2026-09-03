import dotenv from 'dotenv';
dotenv.config();

export const SETTLEMENT_DEADLINE_DAYS = parseFloat(process.env.SETTLEMENT_DEADLINE_DAYS || '10');
export const REMINDER_INTERVAL_HOURS = parseFloat(process.env.REMINDER_INTERVAL_HOURS || '3');

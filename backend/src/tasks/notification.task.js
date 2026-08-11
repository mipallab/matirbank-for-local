import cron from 'node-cron';
import Bank from '../models/Bank.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { sendEmail } from '../services/email.service.js';
import { sendPushNotification } from '../services/push.service.js';

/**
 * Checks if a notification has already been sent for a specific bank and user today
 * @param {string} bankId 
 * @param {string} userId 
 * @param {string} channel - 'email' | 'push'
 * @returns {Promise<boolean>}
 */
const alreadySentToday = async (bankId, userId, channel) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const existing = await Notification.findOne({
    bankId,
    recipientUserId: userId,
    channel,
    sentAt: { $gte: startOfDay, $lte: endOfDay },
  });

  return !!existing;
};

/**
 * Helper to log a notification attempt
 */
const logNotification = async (bankId, userId, channel, message, status) => {
  try {
    await Notification.create({
      bankId,
      recipientUserId: userId,
      channel,
      message,
      status,
    });
  } catch (error) {
    console.error('Failed to log notification:', error);
  }
};

/**
 * Core notification logic
 */
export const runNotificationCheck = async () => {
  console.log('[CRON] Starting 4-month piggy bank collection reminder check...');
  
  try {
    const fourMonthsAgo = new Date();
    fourMonthsAgo.setMonth(fourMonthsAgo.getMonth() - 4);

    // 1. Find all active banks that have not been collected in 4+ months
    const overdueBanks = await Bank.find({
      status: { $in: ['active', 'overdue'] },
      $or: [
        { lastCollectionDate: { $lte: fourMonthsAgo } },
        { lastCollectionDate: null, assignedDate: { $lte: fourMonthsAgo } },
      ],
    }).populate('referredBy');

    console.log(`[CRON] Found ${overdueBanks.length} overdue banks.`);

    for (const bank of overdueBanks) {
      // Flag the bank as overdue in DB dynamically
      if (bank.status !== 'overdue') {
        bank.status = 'overdue';
        await bank.save();
      }

      const referenceDate = bank.lastCollectionDate || bank.assignedDate;
      const formattedDate = new Date(referenceDate).toLocaleDateString('bn-BD');

      // --- Notify the Donor ---
      // Try to find if the donor has a registered user account
      const donorUser = await User.findOne({
        $or: [
          { email: bank.ownerEmail.toLowerCase().trim() },
          { phone: bank.ownerPhone.trim() },
        ],
      });

      if (donorUser) {
        const donorMessage = `আপনার ব্যাংক জমা দেওয়ার সময় হয়েছে। সর্বশেষ জমার তারিখ/বিতরণের তারিখ ছিল: ${formattedDate}।`;

        // Send Email to Donor
        const emailSentToday = await alreadySentToday(bank._id, donorUser._id, 'email');
        if (!emailSentToday) {
          console.log(`[CRON] Sending email to donor: ${donorUser.email}`);
          const emailResult = await sendEmail({
            to: donorUser.email,
            subject: 'মাটির ব্যাংক মনোহরদী - জমা দেওয়ার তাগিদ',
            text: donorMessage,
            html: `<div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e17024; border-radius: 8px;">
                     <h3 style="color: #e17024;">মাটির ব্যাংক মনোহরদী</h3>
                     <p>প্রিয় ${donorUser.name},</p>
                     <p>আপনার ব্যাংকটি ৪ মাস অতিক্রম করেছে এবং জমা দেওয়ার সময় হয়েছে।</p>
                     <p><strong>সর্বশেষ লেনদেন/বিতরণ:</strong> ${formattedDate}</p>
                     <p>অনুগ্রহ করে আপনার নির্ধারিত টিম লিডারের সাথে যোগাযোগ করুন। ধন্যবাদ।</p>
                   </div>`,
          });
          await logNotification(bank._id, donorUser._id, 'email', donorMessage, emailResult.success ? 'sent' : 'failed');
        }

        // Send Push to Donor
        if (donorUser.fcmToken) {
          const pushSentToday = await alreadySentToday(bank._id, donorUser._id, 'push');
          if (!pushSentToday) {
            console.log(`[CRON] Sending push to donor: ${donorUser.name}`);
            const pushResult = await sendPushNotification(donorUser.fcmToken, {
              title: 'আপনার ব্যাংক জমা দেওয়ার সময় হয়েছে',
              body: donorMessage,
              data: { bankId: bank._id.toString() },
            });
            await logNotification(bank._id, donorUser._id, 'push', donorMessage, pushResult.success ? 'sent' : 'failed');
          }
        }
      } else {
        // Donor doesn't have an account, send a direct email to their registration email if valid
        if (bank.ownerEmail) {
          console.log(`[CRON] Donor user not found, sending direct email to: ${bank.ownerEmail}`);
          const directMessage = `প্রিয় ${bank.ownerName}, আপনার মনোহরদী মাটির ব্যাংকটি জমা দেওয়ার সময় হয়েছে (৪ মাস পূর্ণ)।`;
          
          // Since donor has no User account, create a dummy log or skip logging. We will log under a system or skip,
          // but to keep the audit trail clean, we will map notifications to User. Let's find any user or log with a dummy ID,
          // or just skip direct email log if user doesn't exist, OR look up the bank's Team Leader. Let's log it under the Team Leader or System Admin's ID to keep schema valid!
          const admin = await User.findOne({ role: 'team_leader_head' });
          if (admin) {
            const emailResult = await sendEmail({
              to: bank.ownerEmail,
              subject: 'মাটির ব্যাংক মনোহরদী - জমা দেওয়ার তাগিদ',
              text: directMessage,
            });
            await logNotification(bank._id, admin._id, 'email', `Direct email to ${bank.ownerEmail}: ${directMessage}`, emailResult.success ? 'sent' : 'failed');
          }
        }
      }

      // --- Notify the Referrer (if exists) ---
      if (bank.referredBy) {
        const referrer = bank.referredBy;
        const referrerMessage = `আপনার পরিচিত (${bank.ownerName}) ব্যাংটি ৪মাস পূর্ণ হলো। যোগাযোগ নম্বর: ${bank.ownerPhone}।`;

        // Send Email to Referrer
        const refEmailSentToday = await alreadySentToday(bank._id, referrer._id, 'email');
        if (!refEmailSentToday) {
          console.log(`[CRON] Sending email to referrer: ${referrer.email}`);
          const emailResult = await sendEmail({
            to: referrer.email,
            subject: 'মাটির ব্যাংক মনোহরদী - আপনার রেফারেন্স আপডেট',
            text: referrerMessage,
            html: `<div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e17024; border-radius: 8px;">
                     <h3 style="color: #e17024;">মাটির ব্যাংক মনোহরদী</h3>
                     <p>প্রিয় ${referrer.name},</p>
                     <p>আপনার পরিচিত <strong>${bank.ownerName}</strong>-এর মাটির ব্যাংকটি ৪ মাস অতিক্রম করেছে।</p>
                     <p>অনুগ্রহ করে দাতার সাথে যোগাযোগ করুন জমা দেওয়ার জন্য।</p>
                     <p><strong>যোগাযোগ নম্বর:</strong> <a href="tel:${bank.ownerPhone}">${bank.ownerPhone}</a></p>
                     <p>ধন্যবাদ।</p>
                   </div>`,
          });
          await logNotification(bank._id, referrer._id, 'email', referrerMessage, emailResult.success ? 'sent' : 'failed');
        }

        // Send Push to Referrer
        if (referrer.fcmToken) {
          const refPushSentToday = await alreadySentToday(bank._id, referrer._id, 'push');
          if (!refPushSentToday) {
            console.log(`[CRON] Sending push to referrer: ${referrer.name}`);
            const pushResult = await sendPushNotification(referrer.fcmToken, {
              title: 'পরিচিত দাতার ব্যাংক ৪মাস পূর্ণ হয়েছে',
              body: referrerMessage,
              data: { 
                bankId: bank._id.toString(),
                phone: bank.ownerPhone,
              },
            });
            await logNotification(bank._id, referrer._id, 'push', referrerMessage, pushResult.success ? 'sent' : 'failed');
          }
        }
      }
    }

    console.log('[CRON] Notification reminder check finished.');
  } catch (error) {
    console.error('[CRON] Error during notification run:', error);
  }
};

// Schedule cron job to run daily at 21:00 (9:00 PM) Dhaka local time (Asia/Dhaka)
// cron syntax: '0 21 * * *'
export const scheduleCronJob = () => {
  cron.schedule('0 21 * * *', runNotificationCheck, {
    scheduled: true,
    timezone: 'Asia/Dhaka',
  });
  console.log('[CRON] Scheduled daily notification job at 21:00 (Asia/Dhaka)');
};

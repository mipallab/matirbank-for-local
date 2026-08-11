/**
 * Push Notification Service (FCM stub).
 * This service is designed to be easily swapped with a real Firebase Cloud Messaging integration.
 * In a production implementation, you would:
 * 1. npm install firebase-admin
 * 2. Initialize firebase-admin with your serviceAccountKey.json
 * 3. Use admin.messaging().sendToDevice() to send push notifications.
 */

// Placeholder for Firebase Admin SDK initialization:
// import admin from 'firebase-admin';
// import serviceAccount from '../../firebase-credentials.json' assert { type: 'json' };
//
// const initFCM = () => {
//   if (fs.existsSync('../../firebase-credentials.json')) {
//     admin.initializeApp({
//       credential: admin.credential.cert(serviceAccount)
//     });
//     return true;
//   }
//   return false;
// };
// const isFirebaseInitialized = initFCM();

/**
 * Sends a push notification to a recipient user using their FCM token
 * @param {string} fcmToken - Recipient's FCM token
 * @param {object} payload - Notification payload { title, body, data }
 * @returns {Promise<{success: boolean, messageId: string}>}
 */
export const sendPushNotification = async (fcmToken, { title, body, data }) => {
  if (!fcmToken) {
    console.log('[PUSH SERVICE] Push notification skipped: No FCM token provided');
    return { success: false, error: 'No FCM token' };
  }

  // If real Firebase admin is set up, you would do:
  // if (isFirebaseInitialized) {
  //   try {
  //     const response = await admin.messaging().send({
  //       token: fcmToken,
  //       notification: { title, body },
  //       data: data || {},
  //     });
  //     return { success: true, messageId: response };
  //   } catch (error) {
  //     return { success: false, error: error.message };
  //   }
  // }

  console.log('--- [FCM PUSH STUB] ---');
  console.log(`Token: ${fcmToken}`);
  console.log(`Title: ${title}`);
  console.log(`Body: ${body}`);
  if (data) console.log(`Data: ${JSON.stringify(data)}`);
  console.log('----------------------');

  return {
    success: true,
    messageId: `stub-fcm-id-${Date.now()}`,
  };
};

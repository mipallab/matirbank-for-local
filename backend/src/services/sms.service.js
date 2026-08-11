/**
 * SMS service stub.
 * This is structured to easily integrate a paid SMS gateway (like Twilio, BulkSMS, etc.) in the future
 * without touching the core application code.
 */

/**
 * Sends an SMS message to a phone number
 * @param {string} phone - Target phone number
 * @param {string} message - Message contents
 * @returns {Promise<{success: boolean, messageId: string}>}
 */
export const sendSMS = async (phone, message) => {
  console.log('--- [SMS STUB LOG] ---');
  console.log(`Sending SMS to: ${phone}`);
  console.log(`Message: ${message}`);
  console.log('----------------------');

  // Simulate a successful API response from SMS provider
  return {
    success: true,
    messageId: `stub-sms-id-${Date.now()}`,
  };
};

import nodemailer from 'nodemailer';

// Create a transporter using environment variables
// Falls back to a mock/console transporter if configurations are not set
const getTransporter = () => {
  const isSMTPConfigured =
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS;

  if (isSMTPConfigured) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_PORT === '465', // true for 465, false for others
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  } else {
    // Return a mock transporter that logs to console
    return {
      sendMail: async (mailOptions) => {
        console.log('--- [MOCK EMAIL SENT] ---');
        console.log(`To: ${mailOptions.to}`);
        console.log(`Subject: ${mailOptions.subject}`);
        console.log(`Body: ${mailOptions.text}`);
        console.log('-------------------------');
        return { messageId: 'mock-id-' + Date.now() };
      },
    };
  }
};

const transporter = getTransporter();

/**
 * Sends an email notification
 * @param {string} to 
 * @param {string} subject 
 * @param {string} text 
 * @param {string} html 
 * @returns {Promise<any>}
 */
export const sendEmail = async ({ to, subject, text, html }) => {
  const mailOptions = {
    from: process.env.SMTP_FROM || 'noreply@matirbank.org',
    to,
    subject,
    text,
    html: html || text,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Email sending error:', error);
    return { success: false, error: error.message };
  }
};

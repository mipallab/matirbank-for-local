import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';

const isCloudinaryConfigured = 
  process.env.CLOUDINARY_CLOUD_NAME && 
  process.env.CLOUDINARY_API_KEY && 
  process.env.CLOUDINARY_API_SECRET;

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
} else {
  console.log('Cloudinary credentials missing in .env. Falling back to local disk storage in /uploads');
}

/**
 * Uploads a file to Cloudinary if credentials exist, otherwise leaves it in local storage
 * @param {string} localFilePath 
 * @returns {Promise<string>} File URL
 */
export const uploadFile = async (localFilePath) => {
  if (!localFilePath) return null;

  try {
    if (isCloudinaryConfigured) {
      const result = await cloudinary.uploader.upload(localFilePath, {
        folder: 'matir_bank',
      });
      // Delete local file after upload
      fs.unlinkSync(localFilePath);
      return result.secure_url;
    } else {
      // Return a relative or localhost URL for local fallback
      const filename = path.basename(localFilePath);
      // We can generate a relative url. Server will serve /uploads static folder.
      return `/uploads/${filename}`;
    }
  } catch (error) {
    console.error('Cloudinary/Local Upload Error:', error);
    // If Cloudinary fails, fallback to local path url
    const filename = path.basename(localFilePath);
    return `/uploads/${filename}`;
  }
};

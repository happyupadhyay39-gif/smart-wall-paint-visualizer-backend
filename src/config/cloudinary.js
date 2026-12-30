const cloudinary = require('cloudinary').v2;

if (process.env.CLOUDINARY_URL) {
  cloudinary.config({ secure: true });
} else {
  console.warn('CLOUDINARY_URL is not configured; Cloudinary features are unavailable.');
}

module.exports = cloudinary;

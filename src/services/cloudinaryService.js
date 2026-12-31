const { randomBytes } = require('crypto');
const cloudinary = require('../config/cloudinary');

const roomImageFolder = 'smart-wall-paint-visualizer/rooms';
const allowedFormats = ['jpg', 'png'];
const mimeTypeToCloudinaryFormat = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
};
const roomImageDownloadUrlExpirationSeconds = 5 * 60;

function detectImageFormat(buffer) {
  if (!Buffer.isBuffer(buffer)) {
    return null;
  }

  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  if (isJpeg) {
    return 'jpg';
  }

  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const isPng =
    buffer.length >= pngSignature.length &&
    buffer.subarray(0, pngSignature.length).equals(pngSignature);

  return isPng ? 'png' : null;
}

function hasCompleteUploadResponse(result) {
  return (
    result &&
    typeof result.public_id === 'string' &&
    result.public_id.length > 0 &&
    Number.isFinite(result.width) &&
    result.width > 0 &&
    Number.isFinite(result.height) &&
    result.height > 0 &&
    Number.isFinite(result.bytes) &&
    result.bytes > 0 &&
    ['jpg', 'jpeg', 'png'].includes(result.format)
  );
}

async function uploadRoomImage(buffer) {
  const detectedFormat = detectImageFormat(buffer);

  if (!detectedFormat) {
    throw new Error('A valid JPEG or PNG image buffer is required.');
  }

  const options = {
    folder: roomImageFolder,
    public_id: randomBytes(16).toString('hex'),
    unique_filename: false,
    overwrite: false,
    resource_type: 'image',
    type: 'authenticated',
    allowed_formats: allowedFormats,
  };

  return new Promise((resolve, reject) => {
    try {
      const uploadStream = cloudinary.uploader.upload_stream(
        options,
        (error, result) => {
          if (error) {
            return reject(new Error('Room image upload failed.'));
          }

          if (!hasCompleteUploadResponse(result)) {
            return reject(new Error('Cloudinary returned an incomplete upload response.'));
          }

          return resolve({
            publicId: result.public_id,
            width: result.width,
            height: result.height,
            sizeBytes: result.bytes,
            format: result.format,
          });
        }
      );

      uploadStream.on('error', () => {
        reject(new Error('Room image upload failed.'));
      });
      uploadStream.end(buffer);
    } catch (error) {
      reject(new Error('Room image upload failed.'));
    }
  });
}

async function deleteRoomImage(publicId) {
  if (typeof publicId !== 'string' || publicId.trim().length === 0) {
    throw new Error('A valid Cloudinary public ID is required.');
  }

  let result;

  try {
    result = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
      type: 'authenticated',
    });
  } catch (error) {
    throw new Error('Room image deletion failed.');
  }

  if (!result || !['ok', 'not found'].includes(result.result)) {
    throw new Error('Cloudinary returned an incomplete deletion response.');
  }

  return result.result;
}

async function getRoomImageDownloadUrl(publicId, mimeType) {
  if (typeof publicId !== 'string' || publicId.trim().length === 0) {
    throw new Error('A valid Cloudinary public ID is required.');
  }

  const format =
    typeof mimeType === 'string' &&
    Object.prototype.hasOwnProperty.call(mimeTypeToCloudinaryFormat, mimeType)
      ? mimeTypeToCloudinaryFormat[mimeType]
      : null;

  if (!format) {
    throw new Error('A supported image MIME type is required.');
  }

  const expiresAt =
    Math.floor(Date.now() / 1000) + roomImageDownloadUrlExpirationSeconds;

  try {
    const downloadUrl = cloudinary.utils.private_download_url(
      publicId,
      format,
      {
        resource_type: 'image',
        type: 'authenticated',
        expires_at: expiresAt,
        secure: true,
      }
    );

    if (typeof downloadUrl !== 'string' || downloadUrl.trim().length === 0) {
      throw new Error('Cloudinary returned an invalid download URL.');
    }

    const parsedUrl = new URL(downloadUrl);

    if (parsedUrl.protocol !== 'https:' || !parsedUrl.hostname) {
      throw new Error('Cloudinary returned an invalid download URL.');
    }

    return downloadUrl;
  } catch (error) {
    throw new Error('Room image download URL generation failed.');
  }
}

module.exports = {
  uploadRoomImage,
  deleteRoomImage,
  getRoomImageDownloadUrl,
};

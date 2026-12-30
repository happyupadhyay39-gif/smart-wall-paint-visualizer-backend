const multer = require('multer');

const maximumFileSize = 10 * 1024 * 1024;
const allowedMimeTypes = ['image/jpeg', 'image/png'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maximumFileSize,
  },
  fileFilter(req, file, callback) {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      const error = new Error('Unsupported file type. Please upload a JPEG or PNG image.');
      error.statusCode = 415;
      return callback(error);
    }

    return callback(null, true);
  },
});

function detectImageMimeType(buffer) {
  if (!Buffer.isBuffer(buffer)) {
    return null;
  }

  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  if (isJpeg) {
    return 'image/jpeg';
  }

  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const isPng =
    buffer.length >= pngSignature.length &&
    buffer.subarray(0, pngSignature.length).equals(pngSignature);

  return isPng ? 'image/png' : null;
}

function sendUploadError(res, statusCode, message) {
  return res.status(statusCode).json({
    success: false,
    message,
  });
}

function uploadImage(req, res, next) {
  upload.single('image')(req, res, (error) => {
    if (error) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return sendUploadError(res, 413, 'Image file exceeds the 10 MB limit.');
      }

      if (error.statusCode === 415) {
        return sendUploadError(res, 415, error.message);
      }

      if (error instanceof multer.MulterError) {
        return sendUploadError(res, 400, 'Invalid file upload.');
      }

      return next(error);
    }

    if (!req.file) {
      return sendUploadError(res, 400, 'An image file is required.');
    }

    const detectedMimeType = detectImageMimeType(req.file.buffer);

    if (!detectedMimeType) {
      return sendUploadError(
        res,
        415,
        'Unsupported image type. Please upload a valid JPEG or PNG image.'
      );
    }

    if (detectedMimeType !== req.file.mimetype) {
      return sendUploadError(
        res,
        415,
        'File content does not match the declared image type.'
      );
    }

    return next();
  });
}

module.exports = { uploadImage };

const mongoose = require('mongoose');
const Project = require('../models/Project');
const {
  uploadRoomImage,
  deleteRoomImage,
  getRoomImageDownloadUrl,
} = require('../services/cloudinaryService');

const namePath = Project.schema.path('name');
const roomTypePath = Project.schema.path('roomType');
const roomImageDownloadTimeoutMs = 15 * 1000;
const maximumRoomImageDownloadBytes = 10 * 1024 * 1024;
const cloudinaryApiHostname = 'api.cloudinary.com';
const mimeTypeByFormat = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

async function cleanupUploadedImage(publicId) {
  try {
    await deleteRoomImage(publicId);
  } catch (cleanupError) {
    console.error('Project image cleanup failed.');
  }
}

function isValidUploadMetadata(image) {
  return (
    image &&
    typeof image.publicId === 'string' &&
    image.publicId.trim().length > 0 &&
    Number.isFinite(image.width) &&
    image.width > 0 &&
    Number.isFinite(image.height) &&
    image.height > 0 &&
    Number.isFinite(image.sizeBytes) &&
    image.sizeBytes > 0 &&
    typeof image.format === 'string' &&
    typeof mimeTypeByFormat[image.format.toLowerCase()] === 'string'
  );
}

async function createProject(req, res, next) {
  if (!req.user || !req.user._id) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized.',
    });
  }

  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';

  if (
    name.length < namePath.options.minlength ||
    name.length > namePath.options.maxlength
  ) {
    return res.status(400).json({
      success: false,
      message: `Project name must be between ${namePath.options.minlength} and ${namePath.options.maxlength} characters.`,
    });
  }

  const roomType = Object.prototype.hasOwnProperty.call(body, 'roomType')
    ? body.roomType
    : roomTypePath.defaultValue;

  if (!roomTypePath.enumValues.includes(roomType)) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid room type.',
    });
  }

  if (
    !req.file ||
    !Buffer.isBuffer(req.file.buffer) ||
    req.file.buffer.length === 0 ||
    typeof req.file.originalname !== 'string' ||
    req.file.originalname.trim().length === 0
  ) {
    return res.status(400).json({
      success: false,
      message: 'A valid image file is required.',
    });
  }

  let uploadedImage;

  try {
    uploadedImage = await uploadRoomImage(req.file.buffer);
  } catch (uploadError) {
    return res.status(502).json({
      success: false,
      message: 'Image upload failed. Please try again.',
    });
  }

  if (!isValidUploadMetadata(uploadedImage)) {
    if (
      uploadedImage &&
      typeof uploadedImage.publicId === 'string' &&
      uploadedImage.publicId.trim().length > 0
    ) {
      await cleanupUploadedImage(uploadedImage.publicId);
    }

    return res.status(502).json({
      success: false,
      message: 'Image upload failed. Please try again.',
    });
  }

  try {
    const project = await Project.create({
      ownerId: req.user._id,
      name,
      roomType,
      image: {
        publicId: uploadedImage.publicId,
        filename: req.file.originalname,
        mimeType: mimeTypeByFormat[uploadedImage.format.toLowerCase()],
        width: uploadedImage.width,
        height: uploadedImage.height,
        sizeBytes: uploadedImage.sizeBytes,
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Project created successfully.',
      project,
    });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      await cleanupUploadedImage(uploadedImage.publicId);
    }

    return next(error);
  }
}

async function getProjects(req, res, next) {
  if (!req.user || !req.user._id) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized.',
    });
  }

  try {
    const projects = await Project.find({ ownerId: req.user._id }).sort({
      updatedAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: projects.length,
      projects,
    });
  } catch (error) {
    return next(error);
  }
}

async function getProjectById(req, res, next) {
  if (!req.user || !req.user._id) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized.',
    });
  }

  const projectId = req.params && req.params.id;

  if (!mongoose.isObjectIdOrHexString(projectId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid project ID.',
    });
  }

  try {
    const project = await Project.findOne({
      _id: projectId,
      ownerId: req.user._id,
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.',
      });
    }

    return res.status(200).json({
      success: true,
      project,
    });
  } catch (error) {
    return next(error);
  }
}

function isTrustedCloudinaryDownloadUrl(downloadUrl) {
  if (typeof downloadUrl !== 'string' || downloadUrl.trim().length === 0) {
    return false;
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(downloadUrl);
  } catch (error) {
    return false;
  }

  return (
    parsedUrl.protocol === 'https:' &&
    parsedUrl.hostname === cloudinaryApiHostname &&
    parsedUrl.username.length === 0 &&
    parsedUrl.password.length === 0 &&
    parsedUrl.port.length === 0
  );
}

async function cancelImageResponse(response) {
  if (!response || !response.body || response.body.locked) {
    return;
  }

  try {
    await response.body.cancel();
  } catch (error) {
    console.error('Unable to cancel upstream image response.');
  }
}

async function cancelImageReader(reader) {
  try {
    await reader.cancel();
  } catch (error) {
    console.error('Unable to cancel upstream image response.');
  }
}

function matchesImageSignature(buffer, mimeType) {
  if (mimeType === 'image/jpeg') {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (mimeType === 'image/png') {
    const pngSignature = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    return (
      buffer.length >= pngSignature.length &&
      buffer.subarray(0, pngSignature.length).equals(pngSignature)
    );
  }

  return false;
}

async function getProjectImage(req, res, next) {
  if (!req.user || !req.user._id) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized.',
    });
  }

  const projectId = req.params && req.params.id;

  if (!mongoose.isObjectIdOrHexString(projectId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid project ID.',
    });
  }

  let project;

  try {
    project = await Project.findOne({
      _id: projectId,
      ownerId: req.user._id,
    });
  } catch (error) {
    return next(error);
  }

  if (!project) {
    return res.status(404).json({
      success: false,
      message: 'Project not found.',
    });
  }

  const publicId = project.image && project.image.publicId;
  const mimeType = project.image && project.image.mimeType;

  if (
    typeof publicId !== 'string' ||
    publicId.trim().length === 0 ||
    !['image/jpeg', 'image/png'].includes(mimeType)
  ) {
    return res.status(502).json({
      success: false,
      message: 'Unable to retrieve project image.',
    });
  }

  let timeoutSignal;
  let upstreamResponse;
  let reader;

  try {
    const downloadUrl = await getRoomImageDownloadUrl(publicId, mimeType);

    if (!isTrustedCloudinaryDownloadUrl(downloadUrl)) {
      return res.status(502).json({
        success: false,
        message: 'Unable to retrieve project image.',
      });
    }

    timeoutSignal = AbortSignal.timeout(roomImageDownloadTimeoutMs);
    upstreamResponse = await fetch(downloadUrl, {
      redirect: 'manual',
      signal: timeoutSignal,
    });

    if (!upstreamResponse || upstreamResponse.status !== 200) {
      await cancelImageResponse(upstreamResponse);
      return res.status(502).json({
        success: false,
        message: 'Unable to retrieve project image.',
      });
    }

    const contentTypeHeader = upstreamResponse.headers.get('content-type');
    const upstreamMimeType =
      typeof contentTypeHeader === 'string'
        ? contentTypeHeader.split(';', 1)[0].trim().toLowerCase()
        : '';

    if (upstreamMimeType !== mimeType) {
      await cancelImageResponse(upstreamResponse);
      return res.status(502).json({
        success: false,
        message: 'Unable to retrieve project image.',
      });
    }

    const contentLengthHeader = upstreamResponse.headers.get('content-length');

    if (contentLengthHeader !== null) {
      const contentLength = contentLengthHeader.trim();

      if (!/^\d+$/.test(contentLength)) {
        await cancelImageResponse(upstreamResponse);
        return res.status(502).json({
          success: false,
          message: 'Unable to retrieve project image.',
        });
      }

      const contentLengthBytes = Number(contentLength);

      if (
        !Number.isSafeInteger(contentLengthBytes) ||
        contentLengthBytes > maximumRoomImageDownloadBytes
      ) {
        await cancelImageResponse(upstreamResponse);
        return res.status(502).json({
          success: false,
          message: 'Unable to retrieve project image.',
        });
      }
    }

    if (!upstreamResponse.body) {
      return res.status(502).json({
        success: false,
        message: 'Unable to retrieve project image.',
      });
    }

    reader = upstreamResponse.body.getReader();
    const imageChunks = [];
    let receivedBytes = 0;

    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      if (!(value instanceof Uint8Array)) {
        throw new Error('Invalid upstream image data.');
      }

      receivedBytes += value.byteLength;

      if (receivedBytes > maximumRoomImageDownloadBytes) {
        await cancelImageReader(reader);
        reader = null;
        return res.status(502).json({
          success: false,
          message: 'Unable to retrieve project image.',
        });
      }

      imageChunks.push(Buffer.from(value));
    }

    reader.releaseLock();
    reader = null;
    const imageBuffer = Buffer.concat(imageChunks, receivedBytes);

    if (!matchesImageSignature(imageBuffer, mimeType)) {
      await cancelImageResponse(upstreamResponse);
      return res.status(502).json({
        success: false,
        message: 'Unable to retrieve project image.',
      });
    }

    return res.status(200).set({
      'Content-Type': mimeType,
      'Content-Length': String(imageBuffer.length),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    }).send(imageBuffer);
  } catch (error) {
    if (reader) {
      await cancelImageReader(reader);
    } else {
      await cancelImageResponse(upstreamResponse);
    }

    if (
      (timeoutSignal && timeoutSignal.aborted) ||
      (error && error.name === 'TimeoutError')
    ) {
      return res.status(504).json({
        success: false,
        message: 'Project image download timed out.',
      });
    }

    return res.status(502).json({
      success: false,
      message: 'Unable to retrieve project image.',
    });
  }
}

module.exports = {
  createProject,
  getProjects,
  getProjectById,
  getProjectImage,
};

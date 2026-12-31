const mongoose = require('mongoose');
const Project = require('../models/Project');
const {
  uploadRoomImage,
  deleteRoomImage,
} = require('../services/cloudinaryService');

const namePath = Project.schema.path('name');
const roomTypePath = Project.schema.path('roomType');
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

module.exports = { createProject, getProjects, getProjectById };

const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: true,
      trim: true,
    },
    filename: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
      enum: ['image/jpeg', 'image/png'],
    },
    width: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => value > 0,
        message: 'Width must be a positive number.',
      },
    },
    height: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => value > 0,
        message: 'Height must be a positive number.',
      },
    },
    sizeBytes: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => value > 0,
        message: 'Size must be a positive number.',
      },
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    roomType: {
      type: String,
      enum: ['Living Room', 'Bedroom', 'Kitchen', 'Dining Room', 'Other'],
      default: 'Other',
    },
    image: {
      type: imageSchema,
      required: true,
    },
    lastOpenedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

projectSchema.index({ ownerId: 1, updatedAt: -1 });

const Project = mongoose.model('Project', projectSchema);

module.exports = Project;

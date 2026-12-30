const mongoose = require('mongoose');

const hexColourPattern = /^#[0-9A-Fa-f]{6}$/;

const colourSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    hex: {
      type: String,
      required: true,
      trim: true,
      match: [hexColourPattern, 'Colour must be a valid six-digit hexadecimal value.'],
    },
  },
  { _id: false }
);

const patternSchema = new mongoose.Schema(
  {
    patternId: {
      type: String,
      required: true,
      trim: true,
    },
    scale: {
      type: Number,
      min: 15,
      max: 100,
      default: 50,
    },
  },
  { _id: false }
);

const previewImageSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const designSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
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
    },
    isFavourite: {
      type: Boolean,
      default: false,
    },
    designMode: {
      type: String,
      enum: ['solid', 'dual', 'pattern'],
      default: 'solid',
    },
    primaryColour: {
      type: colourSchema,
      required: true,
    },
    secondaryColour: {
      type: colourSchema,
      required: function () {
        return this.designMode === 'dual';
      },
    },
    dualOrientation: {
      type: String,
      enum: ['horizontal', 'vertical'],
      required: function () {
        return this.designMode === 'dual';
      },
    },
    finish: {
      type: String,
      enum: ['Matte', 'Eggshell', 'Satin', 'Glossy'],
      default: 'Matte',
    },
    pattern: {
      type: patternSchema,
      required: function () {
        return this.designMode === 'pattern';
      },
    },
    opacity: {
      type: Number,
      min: 0,
      max: 100,
      default: 72,
    },
    brightness: {
      type: Number,
      min: -30,
      max: 30,
      default: 0,
    },
    intensity: {
      type: Number,
      min: 20,
      max: 120,
      default: 95,
    },
    previewImage: {
      type: previewImageSchema,
    },
  },
  { timestamps: true }
);

designSchema.index({ ownerId: 1, updatedAt: -1 });
designSchema.index({ ownerId: 1, isFavourite: 1 });
designSchema.index({ ownerId: 1, roomType: 1 });
designSchema.index({ projectId: 1 });

const Design = mongoose.model('Design', designSchema);

module.exports = Design;

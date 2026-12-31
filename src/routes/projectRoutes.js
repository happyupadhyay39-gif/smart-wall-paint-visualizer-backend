const express = require('express');
const {
  createProject,
  getProjects,
  getProjectById,
  getProjectImage,
} = require('../controllers/projectController');
const { protect } = require('../middleware/authMiddleware');
const { uploadImage } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.post('/', protect, uploadImage, createProject);
router.get('/', protect, getProjects);
router.get('/:id', protect, getProjectById);
router.get('/:id/image', protect, getProjectImage);

module.exports = router;

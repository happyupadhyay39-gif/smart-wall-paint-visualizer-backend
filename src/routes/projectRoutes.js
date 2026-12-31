const express = require('express');
const { createProject } = require('../controllers/projectController');
const { protect } = require('../middleware/authMiddleware');
const { uploadImage } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.post('/', protect, uploadImage, createProject);

module.exports = router;

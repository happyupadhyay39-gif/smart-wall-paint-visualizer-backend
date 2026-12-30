const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function protect(req, res, next) {
  const authorizationHeader = req.headers.authorization;
  const bearerMatch =
    typeof authorizationHeader === 'string'
      ? authorizationHeader.trim().match(/^Bearer\s+(\S+)$/i)
      : null;
  const token = bearerMatch ? bearerMatch[1] : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized, no token provided.',
    });
  }

  let decodedPayload;

  try {
    decodedPayload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized, token failed.',
    });
  }

  try {
    const user = await User.findById(decodedPayload.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, user no longer exists.',
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { protect };

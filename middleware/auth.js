const services = require("../services");
const { ApiError } = require("../errors");

function authenticate(req, res, next) {
  const user = services.authenticate(req.headers);
  if (!user) {
    throw new ApiError(401, "unauthorized", "Header X-Admin-Key absent ou invalide");
  }
  req.user = user;
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!services.hasRole(req.user, role)) {
      services.record(req.user.name, req.method + " " + req.originalUrl, "-", "denied");
      throw new ApiError(403, "forbidden", "Droits insuffisants");
    }
    next();
  };
}

module.exports = { authenticate, requireRole };

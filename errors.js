class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getOr404(map, id, message) {
  const item = map.get(id);
  if (!item) {
    throw new ApiError(404, "not_found", message);
  }
  return item;
}

function notFound(req, res, next) {
  next(new ApiError(404, "not_found", "Ressource introuvable"));
}

function errorHandler(err, req, res, next) {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "invalid_json", message: "Corps JSON invalide" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "payload_too_large", message: "Corps trop volumineux" });
  }
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.code, message: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "internal_error", message: "Erreur interne" });
}

module.exports = { ApiError, getOr404, notFound, errorHandler };

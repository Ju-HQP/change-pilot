const router = require("express").Router();
const services = require("../services");
const { requireRole } = require("../middleware/auth");
const { ApiError, getOr404 } = require("../errors");
const { validateConfig } = require("../validators");

router.get("/:id", requireRole("lecteur"), (req, res) => {
  res.json(getOr404(services.versions, req.params.id, "Version introuvable"));
});

router.post("/", requireRole("operateur"), (req, res) => {
  const problem = validateConfig(req.body);
  if (problem) {
    throw new ApiError(400, "invalid_config", problem);
  }
  const content = {
    serviceName: req.body.serviceName,
    port: req.body.port,
    logLevel: req.body.logLevel
  };
  const version = services.createVersion(content, req.user.name);
  services.record(req.user.name, "create_config_version", version.id, "ok");
  res.status(201).location("/api/config-versions/" + version.id).json(version);
});

module.exports = router;

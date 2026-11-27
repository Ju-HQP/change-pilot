const router = require("express").Router();
const services = require("../services");
const { requireRole } = require("../middleware/auth");
const { ApiError, getOr404 } = require("../errors");
const { validateTarget } = require("../validators");

router.get("/", requireRole("lecteur"), (req, res) => {
  res.json({ items: Array.from(services.targets.values()) });
});

router.get("/:id", requireRole("lecteur"), (req, res) => {
  res.json(getOr404(services.targets, req.params.id, "Cible introuvable"));
});

router.post("/", requireRole("administrateur"), async (req, res) => {
  const problem = validateTarget(req.body);
  if (problem) {
    throw new ApiError(400, "invalid_body", problem);
  }
  if (services.targets.has(req.body.id)) {
    throw new ApiError(409, "target_exists", "Cette cible existe deja");
  }
  const target = await services.addTarget({
    id: req.body.id,
    name: req.body.name.trim(),
    environment: req.body.environment
  });
  services.record(req.user.name, "create_target", target.id, "ok");
  res.status(201).location("/api/targets/" + target.id).json(target);
});

module.exports = router;

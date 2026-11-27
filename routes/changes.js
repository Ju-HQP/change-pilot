const router = require("express").Router();
const services = require("../services");
const { requireRole } = require("../middleware/auth");
const { ApiError, getOr404 } = require("../errors");
const { validateChange } = require("../validators");

router.post("/", requireRole("operateur"), (req, res) => {
  const problem = validateChange(req.body);
  if (problem) {
    throw new ApiError(400, "invalid_body", problem);
  }
  if (!services.versions.has(req.body.versionId)) {
    throw new ApiError(404, "version_not_found", "Version introuvable");
  }
  const targetIds = Array.from(new Set(req.body.targets));
  for (const id of targetIds) {
    if (!services.targets.has(id)) {
      throw new ApiError(404, "target_not_found", "Cible inconnue : " + id);
    }
  }
  const change = services.createChange(
    req.body.versionId,
    targetIds,
    req.body.justification.trim(),
    req.user.name
  );
  services.record(req.user.name, "create_change", change.id, "ok");
  res.status(201).location("/api/changes/" + change.id).json(change);
});

router.get("/:id", requireRole("lecteur"), (req, res) => {
  res.json(getOr404(services.changes, req.params.id, "Changement introuvable"));
});

router.post("/:id/plans", requireRole("operateur"), async (req, res) => {
  const change = getOr404(services.changes, req.params.id, "Changement introuvable");
  const plan = await services.makePlan(change);
  services.record(req.user.name, "create_plan", change.id, "ok");
  res.status(201).json(plan);
});

router.post("/:id/approvals", requireRole("administrateur"), (req, res) => {
  const change = getOr404(services.changes, req.params.id, "Changement introuvable");
  if (change.status !== "draft") {
    services.record(req.user.name, "approve_change", change.id, "refused");
    throw new ApiError(409, "invalid_transition", "Approbation impossible depuis l'etat " + change.status);
  }
  change.status = "approved";
  change.approvedBy = req.user.name;
  services.record(req.user.name, "approve_change", change.id, "ok");
  res.status(201).json({ changeId: change.id, status: change.status, approvedBy: change.approvedBy });
});

router.post("/:id/executions", requireRole("administrateur"), async (req, res) => {
  const change = getOr404(services.changes, req.params.id, "Changement introuvable");
  if (change.status !== "approved") {
    services.record(req.user.name, "execute_change", change.id, "refused");
    throw new ApiError(409, "not_approved", "Execution impossible depuis l'etat " + change.status);
  }
  if (services.anyLocked(change.targets)) {
    services.record(req.user.name, "execute_change", change.id, "locked");
    throw new ApiError(409, "target_locked", "Un deploiement est deja en cours sur une cible");
  }
  const execution = await services.deploy(change, req.user.name);
  res.status(201).location("/api/executions/" + execution.id).json(execution);
});

module.exports = router;

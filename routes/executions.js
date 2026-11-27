const router = require("express").Router();
const services = require("../services");
const { requireRole } = require("../middleware/auth");
const { ApiError, getOr404 } = require("../errors");

router.get("/:id", requireRole("lecteur"), (req, res) => {
  res.json(getOr404(services.executions, req.params.id, "Execution introuvable"));
});

router.post("/:id/rollbacks", requireRole("operateur"), async (req, res) => {
  const execution = getOr404(services.executions, req.params.id, "Execution introuvable");
  if (execution.status === "running") {
    throw new ApiError(409, "execution_running", "Execution encore en cours");
  }
  if (execution.rolledBack) {
    services.record(req.user.name, "rollback_execution", execution.id, "refused");
    throw new ApiError(409, "already_rolled_back", "Cette execution a deja ete restauree");
  }
  if (!execution.targets.some((t) => t.status === "succeeded")) {
    throw new ApiError(409, "nothing_to_restore", "Aucune cible modifiee a restaurer");
  }
  if (services.anyLocked(execution.targets.map((t) => t.id))) {
    throw new ApiError(409, "target_locked", "Un deploiement est deja en cours sur une cible");
  }
  const rollback = await services.rollback(execution, req.user.name);
  res.status(201).location("/api/rollbacks/" + rollback.id).json(rollback);
});

module.exports = router;

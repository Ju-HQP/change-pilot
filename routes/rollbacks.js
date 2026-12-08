const router = require("express").Router();
const services = require("../services");
const { requireRole } = require("../middleware/auth");
const { getOr404 } = require("../errors");

router.get("/:id", requireRole("lecteur"), (req, res) => {
  res.json(getOr404(services.rollbacks, req.params.id, "Retour arriere introuvable"));
});

module.exports = router;
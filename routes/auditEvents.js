const router = require("express").Router();
const services = require("../services");
const { requireRole } = require("../middleware/auth");

router.get("/", requireRole("administrateur"), (req, res) => {
  res.json({ items: services.audit });
});

module.exports = router;

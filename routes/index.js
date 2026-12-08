const router = require("express").Router();
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

router.use("/targets", require("./targets"));
router.use("/config-versions", require("./configVersions"));
router.use("/changes", require("./changes"));
router.use("/executions", require("./executions"));
router.use("/audit-events", require("./auditEvents"));
router.use("/rollbacks", require("./rollbacks"));

module.exports = router;

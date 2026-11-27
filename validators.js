const LEVELS = ["DEBUG", "INFO", "WARN", "ERROR"];
const ENVIRONMENTS = ["dev", "test", "preprod"];
const ID_PATTERN = /^[a-z0-9-]{1,30}$/;
const NAME_PATTERN = /^[A-Za-z0-9_-]{1,30}$/;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateTarget(body) {
  if (!isObject(body)) {
    return "Corps JSON obligatoire";
  }
  if (typeof body.id !== "string" || !ID_PATTERN.test(body.id)) {
    return "id invalide";
  }
  if (typeof body.name !== "string" || body.name.trim() === "" || body.name.length > 50) {
    return "name invalide";
  }
  if (!ENVIRONMENTS.includes(body.environment)) {
    return "environment invalide";
  }
  return null;
}

function validateConfig(body) {
  if (!isObject(body)) {
    return "Corps JSON obligatoire";
  }
  const keys = Object.keys(body).sort().join(",");
  if (keys !== "logLevel,port,serviceName") {
    return "Champs attendus : serviceName, port, logLevel";
  }
  if (typeof body.serviceName !== "string" || !NAME_PATTERN.test(body.serviceName)) {
    return "serviceName invalide";
  }
  if (!Number.isInteger(body.port) || body.port < 1024 || body.port > 65535) {
    return "port hors plage (1024-65535)";
  }
  if (!LEVELS.includes(body.logLevel)) {
    return "logLevel invalide";
  }
  return null;
}

function validateChange(body) {
  if (!isObject(body)) {
    return "Corps JSON obligatoire";
  }
  if (typeof body.versionId !== "string") {
    return "versionId obligatoire";
  }
  if (!Array.isArray(body.targets) || body.targets.length === 0) {
    return "targets doit etre une liste non vide";
  }
  for (const t of body.targets) {
    if (typeof t !== "string" || !ID_PATTERN.test(t)) {
      return "Identifiant de cible invalide";
    }
  }
  if (
    typeof body.justification !== "string" ||
    body.justification.trim() === "" ||
    body.justification.length > 200
  ) {
    return "justification invalide";
  }
  return null;
}

module.exports = { validateTarget, validateConfig, validateChange };

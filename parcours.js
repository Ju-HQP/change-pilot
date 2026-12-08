const fs = require("fs/promises");
const path = require("path");

const BASE = process.env.BASE_URL || "http://127.0.0.1:8080";
const KEYS = {
  lecteur: "key-lecteur",
  operateur: "key-operateur",
  admin: "key-admin"
};

// FICHIER QUI SUIT LE PARCOURS DE DEMO DANS LES CONSIGNES

const DEV_FILE = path.join(__dirname, "sandbox", "targets", "dev-01", "service-config.json");

// base pour les requêtes API du parcours
async function call(method, url, key, body) {
  const headers = {};
  let payload;
  if (key) {
    headers["X-Admin-Key"] = key;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE + url, {
    method: method,
    headers: headers,
    body: payload
  });
  const text = await res.text();
  return {
    status: res.status,
    headers: res.headers,
    body: text ? JSON.parse(text) : null
  };
}

// verif de condition
function check(label, condition) {
  if (!condition) {
    console.log("ECHEC  " + label);
    process.exit(1);
  }
  console.log("OK     " + label);
}

// plus lisible dans les logs
function title(text) {
  console.log("\n--- " + text);
}

async function main() {
  title("1. Serveur et cibles");
  let res = await call("GET", "/health");
  check("GET /health -> 200", res.status === 200);

  res = await call("GET", "/api/targets", KEYS.lecteur);
  check("GET /api/targets -> 200", res.status === 200);
  console.log("       cibles : " + res.body.items.map((t) => t.id + " (" + t.status + ")").join(", "));

  const initial = await fs.readFile(DEV_FILE);
  console.log("       contenu initial de dev-01 :\n" + initial.toString("utf8"));

  title("2. Acces refuses");
  res = await call("GET", "/api/targets");
  check("sans cle -> 401", res.status === 401);
  res = await call("POST", "/api/config-versions", KEYS.lecteur, {
    serviceName: "demo-service",
    port: 4000,
    logLevel: "DEBUG"
  });
  check("lecteur qui cree une version -> 403", res.status === 403);

  title("3. Donnees invalides");
  res = await call("POST", "/api/config-versions", KEYS.operateur, {
    serviceName: "demo-service",
    port: 99,
    logLevel: "DEBUG"
  });
  check("port hors plage -> 400", res.status === 400);

  title("4. Version et changement");
  res = await call("POST", "/api/config-versions", KEYS.operateur, {
    serviceName: "demo-service",
    port: 4000,
    logLevel: "DEBUG"
  });
  check("creation de la version -> 201", res.status === 201);
  const versionId = res.body.id;
  console.log("       version : " + versionId + " (Location " + res.headers.get("location") + ")");

  res = await call("POST", "/api/changes", KEYS.operateur, {
    versionId: versionId,
    targets: ["dev-01", "test-01"],
    justification: "Passage du port 3000 a 4000"
  });
  check("creation du changement -> 201", res.status === 201);
  const changeId = res.body.id;
  console.log("       changement : " + changeId + " (" + res.body.status + ")");

  title("5. Previsualisation");
  res = await call("POST", "/api/changes/" + changeId + "/plans", KEYS.operateur);
  check("previsualisation -> 201", res.status === 201);
  console.log("       differences sur dev-01 : " + JSON.stringify(res.body.files[0].changes));
  let current = await fs.readFile(DEV_FILE);
  check("fichier dev-01 inchange apres la previsualisation", current.equals(initial));

  title("6. Execution avant approbation");
  res = await call("POST", "/api/changes/" + changeId + "/executions", KEYS.admin);
  check("execution sans approbation -> 409", res.status === 409);
  current = await fs.readFile(DEV_FILE);
  check("fichier dev-01 toujours inchange", current.equals(initial));

  title("7. Approbation");
  res = await call("POST", "/api/changes/" + changeId + "/approvals", KEYS.operateur);
  check("approbation par un operateur -> 403", res.status === 403);
  res = await call("POST", "/api/changes/" + changeId + "/approvals", KEYS.admin);
  check("approbation par un administrateur -> 201", res.status === 201);
  res = await call("POST", "/api/changes/" + changeId + "/approvals", KEYS.admin);
  check("seconde approbation (transition interdite) -> 409", res.status === 409);

  title("8. Deploiement avec echec partiel");
  res = await call("POST", "/api/changes/" + changeId + "/executions", KEYS.admin);
  check("execution -> 201", res.status === 201);
  check("statut global partially_failed", res.body.status === "partially_failed");
  const executionId = res.body.id;
  for (const t of res.body.targets) {
    console.log("       " + t.id + " : " + t.status + (t.reason ? " (" + t.reason + ")" : ""));
  }
  current = await fs.readFile(DEV_FILE, "utf8");
  console.log("       contenu de dev-01 apres deploiement :\n" + current);
  check("dev-01 modifie sur le disque (port 4000)", JSON.parse(current).port === 4000);

  title("9. Consultation de l'execution");
  res = await call("GET", "/api/executions/" + executionId, KEYS.lecteur);
  check("GET execution -> 200", res.status === 200);
  res = await call("GET", "/api/executions/inconnue", KEYS.lecteur);
  check("execution inconnue -> 404", res.status === 404);

  title("10. Retour arriere");
  res = await call("POST", "/api/executions/" + executionId + "/rollbacks", KEYS.lecteur);
  check("retour arriere par un lecteur -> 403", res.status === 403);
  res = await call("POST", "/api/executions/" + executionId + "/rollbacks", KEYS.operateur);
  check("retour arriere -> 201", res.status === 201);
  check("restauration reussie", res.body.status === "succeeded");
  const rollbackLocation = res.headers.get("location");
  check("Location du retour arriere renseignee", rollbackLocation === "/api/rollbacks/" + res.body.id);
  const rollbackRead = await call("GET", rollbackLocation, KEYS.lecteur);
  check("GET du retour arriere -> 200", rollbackRead.status === 200);
  
  current = await fs.readFile(DEV_FILE);
  check("dev-01 identique a l'original", current.equals(initial));
  res = await call("POST", "/api/executions/" + executionId + "/rollbacks", KEYS.operateur);
  check("seconde restauration -> 409", res.status === 409);

  title("11. Audit");
  res = await call("GET", "/api/audit-events", KEYS.operateur);
  check("audit par un operateur -> 403", res.status === 403);
  res = await call("GET", "/api/audit-events", KEYS.admin);
  check("audit par un administrateur -> 200", res.status === 200);

  title("Résumé ---");
  for (const e of res.body.items) {
    console.log("       " + e.date + "  " + e.actor + "  " + e.action + "  " + e.target + "  " + e.result);
  }

  console.log("\nPARCOURS TERMINE");
}

main().catch((e) => {
  console.log("Impossible de joindre l'API sur " + BASE + " : " + e.message);
  console.log("Lancez d'abord le serveur dans un autre terminal : npm start");
  process.exit(1);
});
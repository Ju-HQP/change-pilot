const users = new Map([
  ["key-lecteur", { name: "lea", role: "lecteur" }],
  ["key-operateur", { name: "omar", role: "operateur" }],
  ["key-admin", { name: "ada", role: "administrateur" }]
]);

const ranks = { lecteur: 1, operateur: 2, administrateur: 3 };

function authenticate(headers) {
  const key = headers["x-admin-key"];
  if (typeof key !== "string") {
    return null;
  }
  return users.get(key) || null;
}

function hasRole(user, minRole) {
  return ranks[user.role] >= ranks[minRole];
}

module.exports = { authenticate, hasRole };

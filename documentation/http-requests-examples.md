# Exemple de requêtes HTTP

## Créer une target
http://127.0.0.1:8080/api/targets 
Json  :
{
	"id": "first-demo",
	"name": "Machine test",
	"environment": "test",
	"location": "sandbox/targets/first-demo-01",
	"status": "available"
}
Headers : 
X-Admin-Key : key-admin


http://127.0.0.1:8080/api/changes

abec
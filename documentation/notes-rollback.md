# Notes pour expliquer le rollback (retour en arrière)

Le mécanisme fonctionne de la façon suivante:
Lors du déploiement
- lecture du fichier initial
- save dans un espace de sauvegarde (/snaphots) la config
- applique la nouvelle configuration

Besoin de rollback:
- récupère la sauvegarde dans snapshots
- réécrit le fichier modif avec le contenu de la sauvegarde
- vérifie si le contenu du fichier correspond bien à la sauvegarde précédentes
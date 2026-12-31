# HTRI ERP — Interface React

L’application utilise React, TypeScript et Vite. La phase 3 couvre la connexion par e-mail, le tableau de bord, la navigation selon les rôles et la gestion de session. Les huit routes métier affichent encore des pages d’attente.

## Ouvrir un dossier export

Dans le formulaire de création, choisissez **Export**. Saisissez la compagnie maritime du booking. Vous pouvez sélectionner MSC, Hapag-Lloyd, Messina Line ou Evergreen, ou écrire un autre nom (100 caractères maximum). Le nom du navire et le type de conteneur restent des champs distincts.

Utilisez **Consignes du client** pour les demandes qui concernent tous les conteneurs du dossier, par exemple « Conteneurs propres, secs et sans odeur pour produits alimentaires ». Ce champ facultatif accepte 1 000 caractères. Vérifiez la compagnie et les consignes sur le récapitulatif après enregistrement ou dans le détail du dossier. Les anciens dossiers sans compagnie affichent « Non renseignée ».

## Démarrage local sous Windows

1. Démarrer Django sur `127.0.0.1:8000` avec la configuration locale du projet Backend.
2. Depuis la racine du dépôt Frontend, exécuter `npm.cmd ci` lors de la première installation, puis `npm.cmd run dev`.
3. Ouvrir l’adresse annoncée par Vite et utiliser un compte de test actif. L’administration Django conserve la connexion par nom d’utilisateur.

Les requêtes passent par `/api/v1/` sur la même origine. Vite relaie ce préfixe vers Django en développement. Pour un déploiement, servir `dist/`, transmettre les chemins du serveur au Backend et réserver le repli vers `index.html` aux routes React. Vérifier en particulier les liens directs et le traitement de CSRF.

## Vérification avant livraison

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
git diff --check
```

Ces commandes ne lancent pas de navigateur avec Django. Pour la recette, utiliser des comptes de démonstration et une base isolée.

- Comparer les menus et les requêtes du tableau de bord avec les autorisations de chaque profil. Vérifier le refus d’une URL interdite et le maintien de la session.
- Vérifier le cumul des rôles, le superutilisateur et le renvoi vers `/no-access` sans rôle métier.
- Tester le menu sur téléphone, le rechargement d’une route protégée et la déconnexion dans deux onglets.
- Vérifier que la simple consultation ne déclenche pas de POST d’activité. Tester le retour à la connexion après expiration.

Consulter [l’état de la phase](docs/CURRENT_STATE.md) et, dans le dépôt Backend voisin, `docs/PROJECT_REFERENCE.md` §6.9 pour le contrat de l’API.

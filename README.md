# HTRI ERP — Interface React

L’application utilise React, TypeScript et Vite. La phase 3 couvre la connexion par e-mail, le tableau de bord, la navigation selon les rôles et la gestion de session. Les huit routes métier affichent encore des pages d’attente.

## Planificateur — première utilisation

1. Ouvrez **Programme des voyages → À préparer**. Recherchez le booking et vérifiez le lieu, le rendez-vous et la date du navire. En export, attendez la saisie des numéros et des créneaux par la coordination. En import, le dossier arrive directement.
2. Cochez un conteneur ou deux conteneurs de 20 pieds du même flux. Vérifiez que les horaires et les destinations permettent le groupage. Indiquez la priorité (1 en premier) et sélectionnez **Direct** ou **Via parc HTRI**. Cliquez sur **Préparer le voyage** ou **Grouper les deux conteneurs**.
3. Dans **À valider**, cliquez sur **Reclasser** pour appliquer un changement de priorité. Validez chaque conteneur. Le dernier clic sur **Valider et envoyer à Ali** transmet le voyage. Avant cet envoi, **Reprendre la préparation** annule les validations du brouillon.
4. Dans **Envoyés à Ali**, vérifiez le trajet actuel de chaque conteneur. Sur le **Tableau de bord**, choisissez un compteur, recherchez le client, le booking, le conteneur ou le BT et utilisez **Actualiser** pour récupérer les dernières confirmations. Les cinq compteurs suivent la recherche. Les deux premiers comptent les voyages, les trois autres comptent les conteneurs.
5. **Passage prévu** indique un détour par le parc qui n’a pas encore commencé. **En route vers le parc** suit les arrivées. **Au parc HTRI** correspond aux entrées confirmées. Cliquez sur **Gérer les sorties du parc** pour vérifier le navire, saisir le départ en heure de Tunis et **Programmer la sortie** si nécessaire. Ali affecte ensuite les ressources.
6. Le dépôt au parc termine le premier trajet sans clôturer le voyage. **Voyages terminés** attend la livraison au port en export ou la restitution du vide en import pour tous les conteneurs du voyage. **Suivi des dossiers** permet de retrouver le nombre de conteneurs restants sur le booking.

Le compte ayant uniquement le rôle de planificateur n’affiche plus les raccourcis Opérations, Nouvelle opération et Logistique. Les droits API existants sont conservés.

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

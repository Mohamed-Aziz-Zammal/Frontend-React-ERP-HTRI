# HTRI ERP — Interface React

L’application utilise React, TypeScript et Vite. La phase 3 couvre la connexion par e-mail, le tableau de bord, la navigation selon les rôles et la gestion de session. Les huit routes métier affichent encore des pages d’attente.

## Direction — suivi en lecture seule

Dans **Tableau de bord**, choisissez **Tous les flux**, **Export** ou **Import**. Recherchez un client, un dossier, un booking, un conteneur ou un BT. La recherche conserve le dossier entier et les deux partenaires d’un groupage. Les compteurs couvrent toutes les pages.

| Carte | Utilisation |
|---|---|
| Dossiers | Les échéances les plus proches des dossiers ouverts apparaissent en premier. Filtrez par état. **Voir** ouvre les coordonnées, le prix, les consignes et la progression. |
| Voyages en cours | Voyages transmis à Ali et non terminés, y compris ceux en attente de ressources. Sélectionnez **Voyages terminés** pour les clôtures récentes. Un passage au parc ne double pas le voyage. |
| Conteneurs prévus | Le compteur inclut les numéros manquants. La liste affiche les conteneurs enregistrés. Dépliez un numéro pour consulter les BT, les ressources et la chronologie. |
| Au parc HTRI | Entrées confirmées, heure de dépôt et sortie éventuelle. **En route vers le parc** et **Passage prévu** permettent de suivre les arrivées. |

**À surveiller** filtre les exports ouverts dont le navire est passé ou prévu dans les prochaines 24 heures, les dossiers avec des numéros manquants et les conteneurs à affecter. L’heure est celle de Tunis. Le tableau visible se recharge chaque minute.

**Primes chauffeurs** affiche les montants par chauffeur du lundi au dimanche, indépendamment des filtres des dossiers. **Retour au tableau** restaure la sélection précédente.

## Répartiteur — première utilisation

1. **Chauffeurs** permet de rechercher un nom ou un téléphone dans les listes **Actifs** et **Archivés**. Pour une nouvelle recrue, indiquez son nom et, si possible, son téléphone puis cliquez sur **Ajouter un chauffeur**. Cette fiche sert aux affectations et ne crée pas de compte de connexion. Pour un retour, utilisez **Réactiver** sur la fiche d’origine.
2. Dans **Voyages à affecter**, vérifiez la priorité et les trajets de chaque conteneur, notamment si le groupage indique **Trajets différents**. Cliquez sur **Choisir le chauffeur et le matériel** ou, depuis le suivi, sur **Choisir le chauffeur**. Vérifiez le début prévu à Tunis, puis saisissez la fin ou choisissez une durée de 2, 4 ou 8 heures. Les trois listes apparaissent lorsque les deux horaires sont valides. Un changement d’horaire efface les sélections pour vérifier à nouveau la disponibilité.
3. Filtrez chaque liste par nom, téléphone ou immatriculation, puis sélectionnez le chauffeur, le camion et la remorque. Décochez **Afficher uniquement les disponibles** pour voir les motifs de blocage. Relisez le récapitulatif et confirmez. Un groupage partage la première affectation.
4. Après un appel, cherchez le numéro dans **Suivi des conteneurs** et vérifiez le booking et le BT. Cliquez sur **Mettre à jour la situation**. Dans **📞 Point avec le chauffeur**, utilisez **Démarrer** au départ, puis **Confirmer** à chaque étape annoncée. Ouvrir la fiche ne change pas l’état. Pour un groupage, confirmez les étapes de chaque conteneur séparément. **Toutes les étapes** affiche les filtres supplémentaires.
5. Dans **Parc HTRI**, programmez la sortie si elle n’existe pas déjà. Après la dépose, chaque conteneur peut repartir séparément avec d’autres ressources. **Affecter la sortie** ouvre la fiche concernée. L’entrée au parc reste visible jusqu’au départ effectif.
6. Confirmez la livraison au port en export et le retour du vide en import. Pour une prime, vérifiez le chauffeur et le BT, notamment après un passage au parc. Contrôlez le montant dans **Primes de la semaine** (lundi à dimanche).
7. En cas de départ de l’entreprise, cliquez sur **Archiver** et confirmez. Une affectation ou un voyage en cours bloque l’archivage. Les primes et l’historique restent consultables.

### Les deux parcs

- **Parc automobile** permet au répartiteur de vérifier les disponibilités sur un créneau. La réservation se fait depuis le voyage.
- **Parc HTRI** affiche en premier les conteneurs déposés 🅿️, avec l’entrée, la durée du séjour et la sortie éventuelle. **Vers le parc** affiche ceux qui sont déjà en route 🚛. **Passage au parc prévu** indique les autres passages programmés 📅. Les compteurs sont globaux et la recherche filtre uniquement la liste sélectionnée.

### Repères pour un export

⚪ En attente de validation chez le planificateur → 🟡 Validé, à affecter → 🟠 Affecté → 🚛 En route vers le dépôt → 📦 Vide récupéré → 🔵 En route vers le client → 🏭 Chez le client → 🟠 En chargement → 🟢 Chargé.

En direct, passez à 🚛 En route vers le port puis ✅ Livré au port. Via le parc, confirmez d’abord 🚛 En route vers le parc puis 🅿️ Au parc plein. Programmez et affectez ensuite la sortie vers le port.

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

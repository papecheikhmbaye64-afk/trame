# Trame

Trame est une application web d'emploi du temps pour étudiants. Elle affiche la semaine d'un coup d'œil, permet de déplacer les cours à la souris ou au doigt, et gère les matières, les vacances et les examens.

Elle est écrite en HTML, CSS et JavaScript (modules ES), **sans dépendance ni étape de build**.

## Fonctionnalités

- **Trois vues** : jour, semaine et mois.
- **Séances** de type CM, TD, TP ou activité : ponctuelles, hebdomadaires ou une semaine sur deux.
- **Modification d'une série** : cette séance, celle-ci et les suivantes, ou toutes les séances.
- **Glisser-déposer** pour déplacer et redimensionner les séances, avec un pas de 15 ou 30 minutes.
- **Chevauchements** signalés, sans bloquer l'enregistrement.
- **Matières** avec nom, code, couleur et types de séance proposés. Chacune peut être masquée.
- **Périodes** : vacances, examens, rendus. Elles peuvent suspendre les séances récurrentes.
- **Annuler et rétablir** les modifications.
- **Réglages** : thème clair, sombre ou automatique, premier jour de la semaine, jours et plage horaire affichés, dates du semestre.
- **Sauvegarde et import** au format JSON.
- **Interface adaptée** à l'ordinateur, à la tablette et au téléphone.

### Sur téléphone

- Barre d'onglets en bas (Jour, Semaine, Mois, Menu) et bouton d'ajout à portée du pouce.
- Noms des matières affichés dans les vues semaine et mois (les noms longs peuvent être coupés dans le mois).
- Formulaire de séance en plein écran : titre et boutons restent en place, seul le contenu défile.
- Accès aux réglages par la roue dentée en haut de l'écran ou depuis le menu.

## Démarrage

L'application utilise des modules ES : il faut la servir par HTTP. Ouvrir `index.html` directement depuis le disque ne fonctionne généralement pas.

Avec [Node.js](https://nodejs.org/) (18 ou plus récent), depuis le dossier du projet :

```bash
npm start
```

Puis ouvrez <http://localhost:8080>.

La commande utilise `npx serve`, qui est téléchargé au premier lancement. `npm install` n'est pas nécessaire. Tout autre serveur de fichiers statiques convient, par exemple :

```bash
python3 -m http.server 8080
```

Au premier lancement, un emploi du temps d'exemple est chargé, calé sur la semaine en cours.

## Utilisation

### Souris et tactile

| Action | Geste |
|---|---|
| Créer une séance | Clic ou tap sur une zone vide de la grille |
| Ouvrir le menu d'une séance | Clic, tap ou clic droit sur la séance |
| Modifier une séance | Double clic ou double tap |
| Déplacer une séance | Glisser (au doigt : appui long, puis glisser) |
| Redimensionner | Tirer les poignées de la séance |
| Changer de période | Balayer horizontalement (tactile) |

Un déplacement ne concerne que la séance saisie. Pour une série, la notification propose de l'appliquer à toutes les séances.

### Clavier

| Touche | Action |
|---|---|
| `N` | Nouvelle séance |
| `T` | Revenir à aujourd'hui |
| `1` / `2` / `3` | Vue jour / semaine / mois |
| `←` / `→` | Période précédente / suivante |
| `Ctrl/⌘ + Z` | Annuler |
| `Ctrl/⌘ + Maj + Z` | Rétablir |

Quand une séance a le focus dans la grille :

| Touche | Action |
|---|---|
| `Entrée` ou `Espace` | Ouvrir le menu |
| Flèches | Déplacer la séance |
| `Maj + ↑` / `↓` | Raccourcir ou allonger |
| `Suppr` ou `Retour arrière` | Supprimer |

## Données

Les données sont enregistrées dans le navigateur (`localStorage`, clé `trame.v1`). Elles restent sur l'appareil et ne sont pas synchronisées.

Effacer les données du navigateur supprime l'emploi du temps. Pour le conserver ou le transférer, utilisez **Réglages → Copier la sauvegarde**, puis **Importer** sur l'autre appareil.

## Tests

```bash
npm test
```

Les tests utilisent le lanceur intégré à Node.js. Ils couvrent la logique métier : dates, récurrences, exceptions, chevauchements et validation des données.

## Structure du projet

```
trame/
├── index.html
├── package.json
├── css/            Styles : variables de thème, mise en page, grille, mobile…
├── js/
│   ├── main.js     Point d'entrée
│   ├── domain/     Modèle, commandes, récurrences, conflits (sans interface)
│   ├── state/      Store, historique et persistance
│   ├── ui/         Vues, panneaux, dialogues et gestes
│   └── lib/        Utilitaires : dates, DOM, couleurs
└── tests/
    └── domain.test.mjs
```

## Architecture

- Les **commandes** (`js/domain/commands.js`) sont des fonctions pures : elles reçoivent les données et en renvoient une nouvelle version.
- Le **store** (`js/state/store.js`) applique ces commandes et conserve l'historique d'annulation (80 étapes).
- L'**interface** (`js/ui/`) se redessine à chaque changement d'état.

Une série est stockée comme une seule séance. Les occurrences sont calculées à l'affichage, et les modifications isolées sont enregistrées comme exceptions.

## Crédits

Polices embarquées : Plus Jakarta Sans et Instrument Serif, sous licence SIL OFL.

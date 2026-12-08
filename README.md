# URLHub, lecteur (`huburl.github.io/-`)

Partie **publique** d’URLHub. Ce dépôt ne contient aucune fonction de gestion : il ouvre les liens courts et affiche les pages de liens créés dans le gestionnaire (`https://huburl.github.io/manage/`, dépôt `manage`).

## Adresses

| Adresse | Effet |
|---|---|
| `/-/CODE` | Lien court : redirection (mot de passe, avertissement, consentement si configurés). |
| `/-/CODE?q=1` | Idem, compté comme un scan de QR code. |
| `/-/CODE?preview` | Test depuis le gestionnaire : non compté. |
| `/-/@nom` | Page de liens complète. |
| `/-/@nom?embed=1` | Version intégrable dans une `<iframe>` (`&target=top` : liens dans la fenêtre parente ; `&bg=0` : fond transparent). |
| `/-/?id=…`, `?c=CODE`, `?p=nom` | Variantes par paramètres. |
| `/-/` | Courte page d’accueil avec un lien vers le gestionnaire. |

## Fonctionnement

GitHub Pages renvoie `404.html` pour toute adresse inconnue **sans changer l’adresse affichée**. `index.html` et `404.html` sont donc **le même fichier** : un routeur qui lit le chemin et affiche la bonne vue. Il n’y a aucune redirection intermédiaire, ce qui garde l’adresse propre et conserve le paramètre `?q=1` des QR codes.

Une page de liens atteinte par un lien court s’affiche directement, sans second chargement.

**Fragment conservé** : à la redirection, le fragment du lien court (`/-/CODE#…`) est recopié sur la destination, comme le ferait une redirection HTTP. C’est ce qui permet à huburl/one de partager `/-/CODE#k=CLÉ` : la clé de déchiffrement n’est jamais enregistrée dans Firestore ni envoyée au serveur.

**Après toute modification de `index.html`, recopiez-le en `404.html`.**

## Structure

```
-/
├── index.html  404.html   # routeur (fichiers identiques)
├── .nojekyll
├── css/public.css         # vues de redirection, consentement, erreurs
├── css/bio.css            # pages de liens                 ⟷ partagé avec « manage »
├── js/reader.js           # routeur, redirection, statistiques, pages de liens
├── js/firebase-config.js  ⟷ partagé    js/utils.js ⟷ partagé
├── js/collect.js          ⟷ partagé    js/bio-render.js ⟷ partagé
└── icons/
```

Les fichiers marqués « partagé » doivent rester identiques à ceux du dépôt `manage`.

## Identité graphique

- **Logo** : le repère d’un QR code (carré outremer) dont le centre rose s’échappe : le code imprimé reste, sa destination change. `icons/logo.svg` s’éclaircit automatiquement en mode sombre ; `icons/favicon.svg` et les PNG utilisent la version sur pastille outremer.
- **Couleurs** : outremer `#2b2fd1` (marque, clics), rose `#ff4f8b` (scans, destination active), encre `#17183b`, papier `#f4f5fb`. Variante sombre dans les variables CSS.
- **Typographie** : Archivo (Google Fonts), chasse normale pour le texte, chasse large (`font-stretch: 125%`) pour les titres ; IBM Plex Mono pour les codes courts.
- **Mobile first** : styles de base pour le téléphone, `min-width` pour l’ordinateur. Navigation par onglets en bas d’écran, cibles tactiles de 44 px, champs en 16 px (pas de zoom iOS), fenêtres plein écran avec l’action principale sous le pouce.

## Réglages

- `window.READER_BASE` (en tête de `index.html` et `404.html`) vaut `"/-/"`. Mettez `"/"` si un domaine personnalisé pointe directement sur ce dépôt.
- `js/firebase-config.js` : `shortBaseUrl`, `managerUrl`, `geoEndpoint`, `statsRetentionDays`.

Les règles Firestore, la mise en place Firebase et la section RGPD sont décrites dans le README du dépôt `manage`.

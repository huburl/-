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

## Réglages

- `window.READER_BASE` (en tête de `index.html` et `404.html`) vaut `"/-/"`. Mettez `"/"` si un domaine personnalisé pointe directement sur ce dépôt.
- `js/firebase-config.js` : `shortBaseUrl`, `managerUrl`, `geoEndpoint`, `statsRetentionDays`.

Les règles Firestore, la mise en place Firebase et la section RGPD sont décrites dans le README du dépôt `manage`.

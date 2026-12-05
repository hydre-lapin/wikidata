# WikiMasters — Prix et collection

Version locale de [WikiMastersTools-kzfamily](https://github.com/qkerman/WikiMastersTools-kzfamily), réduite aux fonctions suivantes :

- Prix moyen de chaque carte de ta collection.
- Prix moyen sur la fiche d’une annonce Marketplace.
- Classement Plus chères avec chargement des prix de la collection.
- Récapitulatif des prix après l’ouverture d’un paquet.

Les ventes récentes renvoyées par WikiMasters sont moyennées par rareté. Les prix se chargent progressivement, à raison d’une requête toutes les deux secondes, avec une cadence partagée entre les onglets et une pause automatique si le serveur limite les demandes.

## Installation dans Firefox

1. Ouvre about:debugging#/runtime/this-firefox.
2. Clique sur Charger un module temporaire.
3. Sélectionne manifest.json dans ce dossier.
4. Recharge WikiMasters.

Pour mettre à jour l’extension temporaire, clique sur Recharger, puis recharge WikiMasters.

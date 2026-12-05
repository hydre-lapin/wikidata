# WikiMasters — Prix et collection

Version locale de [WikiMastersTools-kzfamily](https://github.com/qkerman/WikiMastersTools-kzfamily), réduite aux fonctions suivantes :

- Prix moyen de chaque carte de ta collection.
- Prix moyen sur la fiche d’une annonce Marketplace.
- Classement Plus chères avec chargement des prix de la collection.
- Récapitulatif des prix après l’ouverture d’un paquet.

Les prix affichés correspondent à la moyenne hebdomadaire officielle, par rareté. Leur cache est local. La route d’historique étant limitée, les demandes sont espacées de 6,5 secondes et une limitation du service déclenche une pause automatique. Les cartes visibles et la dernière enchère gagnée passent en priorité.

## Installation dans Firefox

1. Ouvre about:debugging#/runtime/this-firefox.
2. Clique sur Charger un module temporaire.
3. Sélectionne manifest.json dans ce dossier.
4. Recharge WikiMasters.

Pour mettre à jour l’extension temporaire, clique sur Recharger, puis recharge WikiMasters.

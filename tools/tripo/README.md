# Château Tripo pour Lila

Premier modèle à générer avec Tripo 3D, à partir de texte :

> Château de princesse chaleureux en pierre calcaire ivoire, deux tours rondes aux toits en ardoise mauve, une grande porte voûtée ouverte au centre de la façade avant, vitraux colorés, détails dorés. Modèle architectural isolé, symétrique, de plain-pied, sans terrain, sans socle ni personnages. Style conte semi-réaliste, silhouette lisible sur téléphone.

Exporter un GLB statique texturé allégé (12 000 triangles maximum). L’entrée doit faire face à +Z en coordonnées glTF. Le script applique la géométrie et échantillonne les couleurs de base aux sommets pour le moteur mobile. La salle du trône et le déclencheur d’entrée appartiennent au jeu.

Depuis la racine du dépôt, avec Blender installé :

```sh
blender -b --python-exit-code 1 -P tools/tripo/importer.py -- chateau.glb jeu.js
```

Un dernier argument facultatif fait pivoter le modèle en degrés avant sa mise à l’échelle. Vérifier l’alignement de la porte avec le tapis rose et tester l’aller-retour au château, puis augmenter la version du cache dans sw.js lors de la publication.

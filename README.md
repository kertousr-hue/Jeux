# Lila et les étoiles

Un monde ouvert en 3D à explorer en famille. Déplace Lila librement avec le joystick tactile, les flèches, ZQSD ou WASD. Saute avec le bouton Sauter ou la barre d’espace. Les dix étoiles du royaume peuvent être ramassées dans n’importe quel ordre et sont sauvegardées sur l’appareil.

Le jeu utilise WebGL et propose un rendu 3D sur Canvas lorsque WebGL est indisponible. Les modèles et les sons sont générés dans le navigateur. Lance `python -m http.server 8000` puis ouvre `http://localhost:8000`. Pour l’installation en PWA sur un téléphone, sers les fichiers en HTTPS. Après la mise en cache initiale, le jeu peut être relancé hors connexion.

## Projets 3D intégrés

Les sources complètes de Sheepdog Sim, Obi Farm 3D et Island sont épinglées en sous-modules dans `projets/`. Utiliser `git submodule update --init --recursive` pour les télécharger. Chaque projet conserve ses licences et sa procédure de lancement.

Le jeu principal reste autonome. La prairie propose une activité de troupeau écrite pour Lila. La ferme utilise les sons de chien et de poule adaptés de Sound.js (Obi Farm 3D, licence MIT incluse dans jeu.js). La côte et son cycle de lumière sont une adaptation originale des idées d’Island. Aucun téléchargement des sous-modules n’est nécessaire sur le téléphone.

## Neige, le poney royal
Approche le poney blanc dans la prairie et touche Monter (ou E au clavier). Le joystick permet de chevaucher et le bouton Descendre ramène Lila à pied. La monture reste dehors à l'entrée du château. Le modèle est procédural, sans API payante.

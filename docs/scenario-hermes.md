# Hermès, le guide du temps retrouvé

Hermès est une caricature BD d’Alexandre. Il s’adresse au visiteur et part d’une scène familière, comme le compte rendu à finir le soir. Il propose un premier test, montre le gain possible et invite le visiteur à décider ce qu’il ferait du temps repris.

## Avatar

Hermès porte une veste technique blanc nacré, un pantalon vert pétrole et des chaussures futuristes avec deux ailes aux talons. L’avatar en pied est créé avec ImageGen à partir du portrait fourni par Alexandre, puis décliné en tenue futuriste.

Sur ordinateur, Hermès reste en bas à droite tant que la place est libre. Si une lecture ou un bouton arrive dans cette zone, il se place au-dessus du contenu, à droite. Il attend que la place soit libre et que le défilement se calme avant de redescendre. Sur mobile, sa place est fixe sous le menu. Le texte suit la section après une courte pause de lecture. Le visiteur peut réduire le message en gardant l’avatar et ouvrir la conversation quand il le souhaite.

## Fil de visite

| Étape | Ce qu’Hermès aide à faire |
| --- | --- |
| Accueil | Imaginer le temps qu’on aimerait récupérer et choisir une première piste. |
| Méthode | Repérer une tâche fréquente et mesurer sa durée réelle. |
| Offres | Choisir entre formation, tutorat et automatisation selon cette tâche. |
| Démonstrations | Voir comment passer des notes de réunion à des décisions à relire, ou tester un tri de demandes. |
| Accompagnement | Garder une méthode réutilisable et savoir où vérifier le résultat. |
| Présentation d’Alexandre | Imaginer une séance avec un exemple tiré de son activité. |
| Témoignages | Repérer un usage similaire et en tirer un essai à sa portée. |
| FAQ | Choisir un format compatible avec sa semaine. |
| Discussion | Décider à quoi consacrer le temps repris : clients, travail de fond, pause ou soirée libre. |
| Contact | Décrire une tâche, sa fréquence et le résultat attendu. |
| Pied de page | Repartir avec une action simple, avec ou sans prise de contact. |

Le scénario s’appuie sur la reconnaissance d’une situation, la projection dans une journée différente et un premier engagement facile à prendre. Les témoignages aident à repérer un usage qui ressemble au sien. Les temps indiqués dans les exemples sont des hypothèses à comparer à ses propres mesures.

Le visiteur peut choisir entre rédaction, tâches répétitives et semaines trop chargées. Hermès reprend sa dernière piste aux étapes pertinentes. Les messages exacts et les réponses sont dans [le scénario du site](../assets/scripts/tempo-scenario.mjs).

## Prompt de l’avatar

> Use case: stylized-concept. Asset type: full-body tiny mascot for Alexandre Paviel’s website. Edit the supplied French comic caricature of Alexandre as Hermes. Change only his clothes and shoes to a striking futuristic everyday messenger outfit. Replace the entire gray business suit and blue shirt with a pearl-white cropped technical jacket, high asymmetric standing collar, deep petrol panels and sparse glowing mint piping, a fitted dark teal inner layer, and tapered dark petrol utility trousers with understated sci-fi seams. Replace the ordinary sneakers with futuristic white and teal high-top boots with sculpted soles. Each boot still has one clear cream-and-mint feather wing solidly attached to the outer heel. Both complete boots and both feather wings must be visible. Keep the recognizable face, complexion, expression, earrings, slim mustache/goatee and neat long braided locs. Keep the full-body pose and the contemporary Franco-Belgian comic style with expressive ink lines, flat textured colors and cell shadows. Make a clear silhouette readable at a tiny size. Center the complete figure with a modest margin on all sides. Produce genuinely transparent alpha around the character; no dark vignette, halo, floor, prop, text, speech bubble or wings on the lower legs or back. Adult professional, friendly messenger, stylish near future, not a superhero costume.

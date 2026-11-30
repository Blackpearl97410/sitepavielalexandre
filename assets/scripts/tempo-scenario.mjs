export const chapters = [
  {
    id: 'hero', title: 'Le temps que vous voulez retrouver',
    line: 'Quelle tâche vous suit encore après le travail ? C’est par elle qu’on commence.',
    detail: 'Pensez à la dernière tâche qui vous a fait dire « Je finirai ce soir ». Je vous montre comment en faire un essai simple. Choisissez ce que vous aimeriez reprendre en main.',
    topics: ['write', 'workflow', 'balance']
  },
  {
    id: 'statement', title: 'Repérer ce qui déborde',
    line: 'Sur votre dernier compte rendu, où part le temps ? Chercher, rédiger ou vérifier ?',
    detail: 'Chronométrez chaque étape une seule fois. Si vous passez surtout du temps à retrouver l’information, on commence par organiser vos notes. Vous saurez quoi changer avant de choisir un outil.',
    topics: ['start', 'measure']
  },
  {
    id: 'work', title: 'Choisir le bon levier',
    line: 'Vous refaites le même copier-coller chaque lundi ? Votre prochain lundi est déjà un bon test.',
    detail: 'Vous bloquez au démarrage ? On construit une trame. Vous butez sur un dossier précis ? On le débloque ensemble. Vous suivez toujours les mêmes étapes ? On teste une automatisation et on garde un contrôle pour les exceptions.',
    topics: ['training', 'workflow', 'balance']
  },
  {
    id: 'demonstrations', title: 'Voir ce qui change dans la pratique',
    line: 'Réunion terminée. Et si les décisions étaient prêtes à relire avant de fermer l’ordi ?',
    detail: 'Prenons quatre réunions par semaine. Si chaque compte rendu passe de 40 à 25 minutes, relecture comprise, c’est une heure reprise avant le réglage initial. À vous de vérifier l’écart avec vos propres notes.',
    topics: ['write', 'workflow', 'measure']
  },
  {
    id: 'capabilities', title: 'Garder la méthode',
    line: 'Lundi prochain, ouvrez votre trame. Les étapes et les points à vérifier sont déjà là.',
    detail: 'Sur votre propre dossier, on écrit les étapes, on teste les points de contrôle et on repère les cas où reprendre la main. Votre livrable, c’est une méthode que vous savez refaire seul.',
    topics: ['training', 'measure', 'balance']
  },
  {
    id: 'studio', title: 'Travailler sur vos vrais sujets',
    line: 'Venez avec le dossier que vous repoussez. C’est sur lui qu’on travaille ensemble.',
    detail: 'Un brouillon, un tableur ou un dossier en cours suffit. On essaie la méthode avec vos contraintes et vos critères de qualité. Vous pouvez voir ce qu’elle change sur le travail qui vous attend déjà.',
    topics: ['training', 'contact']
  },
  {
    id: 'temoignages', title: 'Vous projeter',
    line: 'Cherchez un retour qui vous ressemble. Quel geste pourriez-vous essayer cette semaine ?',
    detail: 'Repérez une personne qui hésitait sur le même point que vous. Retenez un geste qu’elle décrit et testez-le sur une de vos tâches. Vous pourrez juger ce qui se transpose à votre situation.',
    topics: ['start', 'measure']
  },
  {
    id: 'faq', title: 'Choisir ce qui tient dans votre agenda',
    line: 'Vous manquez déjà de temps ? Partons du créneau que vous pouvez vraiment dégager.',
    detail: 'En une seule étape, choisissez la tâche et le créneau que vous pourriez lui consacrer. La FAQ vous aide à voir quel accompagnement correspond à votre point de départ.',
    topics: ['pricing', 'training', 'contact']
  },
  {
    id: 'discutons', title: 'Décider à quoi servira le temps retrouvé',
    line: 'Si vous récupérez une heure chaque semaine, à quoi la consacrez-vous ?',
    detail: 'Imaginez vendredi prochain. Vous pourriez fermer l’ordinateur à l’heure, reprendre un projet de fond ou rappeler ce client que vous remettez à demain. Choisissez un résultat que vous pourrez remarquer.',
    topics: ['balance', 'measure', 'contact']
  },
  {
    id: 'contact', title: 'Faire un premier pas',
    line: 'Un document qui traîne suffit pour commencer. Décrivez ce qui coince en une phrase.',
    detail: '« Chaque semaine, je perds du temps à… » Complétez la phrase et indiquez ce que vous aimeriez changer. C’est assez pour cadrer ensemble un premier essai.',
    topics: ['contact', 'pricing']
  },
  {
    id: 'footer', title: 'Une idée à emporter',
    line: 'Avant de partir, choisissez la prochaine tâche à chronométrer. C’est votre premier test.',
    detail: 'La prochaine fois que vous lancez cette tâche, notez l’heure de début et l’heure où le résultat est prêt. Gardez ce repère pour comparer. Si vous souhaitez travailler sur ce cas, le formulaire est juste ici.',
    topics: ['contact', 'start']
  }
];

export const paths = {
  write: {
    label: 'Rédiger plus vite',
    notes: {
      statement: 'Pour votre prochain compte rendu, lancez le chrono aux notes et arrêtez-le après la relecture.',
      work: 'Vous rédigez souvent le même type de document ? On prépare une trame qui garde votre ton.',
      demonstrations: '« Relancer le devis vendredi. » Une bonne trame vous rappelle de vérifier qui s’en charge.',
      capabilities: 'À la prochaine réunion, partez avec vos rubriques déjà prêtes. Gardez le contrôle sur les faits.',
      contact: 'Quel document vous prend trop de temps ? Décrivez ce que vous devez absolument vérifier.'
    }
  },
  workflow: {
    label: 'Réduire les répétitions',
    notes: {
      statement: 'Quel copier-coller risque de revenir demain ? Notez d’où vient la donnée et où elle doit aller.',
      demonstrations: 'Essayez le tri sur cinq demandes. Les cas ambigus restent à valider.',
      capabilities: 'Gardez la liste des exceptions à portée de main. Vous saurez exactement quand intervenir.',
      contact: 'Décrivez un geste répétitif et le cas où il ne faut surtout pas l’exécuter automatiquement.'
    }
  },
  balance: {
    label: 'Alléger mes semaines',
    notes: {
      statement: 'Quelle tâche emportez-vous chez vous ? Repérez l’étape qui vous retient encore au bureau.',
      work: 'Pour récupérer votre fin de journée, choisissons une tâche sur laquelle agir cette semaine.',
      demonstrations: 'Testez un créneau unique pour les réponses courantes. À quelle heure fermez-vous l’ordi ?',
      discutons: 'Si l’essai vous rend du temps, réservez-le dès maintenant à un projet, une pause ou une soirée libre.',
      contact: 'Qu’est-ce qui déborde sur votre temps à vous ? Dites à quoi ressemblerait une bonne fin de journée.'
    }
  }
};

export const replies = {
  balance: {
    question: 'Alléger mes semaines',
    keywords: /semaine|soiree|ma vie|quotidien|surcharge|debord|agenda|pause|finir plus tot|equilibre/,
    text: 'Choisissez une tâche qui vous retient après le travail. Si vous répondez toujours aux mêmes demandes, préparez un modèle et essayez de traiter les réponses dans un seul créneau. Voyez si votre journée se termine plus tôt.',
    link: ['#statement', 'Commencer par une tâche']
  },
  measure: {
    question: 'Mesurer le gain',
    keywords: /mesur|combien de temps|quantifier|calcul|rentab|minutes|heures/,
    text: 'Comparez deux exécutions complètes de la tâche, vérification comprise. Multipliez l’écart par le nombre de répétitions, puis déduisez le temps de réglage et de maintenance. Vous obtenez le gain net.',
    link: ['#statement', 'Revenir à la méthode']
  },
  pricing: {
    question: 'Durée et tarif',
    keywords: /tarif|prix|budget|financ|cout|combien ca coute|duree|cpf/,
    text: 'Le format et le tarif varient selon votre point de départ et votre objectif. Commencez par ce que vous voudriez savoir faire sur votre prochain dossier. Cela vous aidera à choisir.',
    link: ['#faq', 'Voir la FAQ']
  },
  write: {
    question: 'Rédiger plus vite',
    keywords: /redig|contenu|texte|ecrir|article|newsletter|compte.rendu|reuni|transcri|mail|post|visuel/,
    text: 'Pour un compte rendu, partez de vos notes. Faites en sortir les décisions, les responsables et les prochaines actions, puis vérifiez ces trois éléments avant de partager. Vous pouvez consacrer la marge retrouvée au suivi des actions.',
    link: ['#demonstrations', 'Voir les cas pratiques']
  },
  workflow: {
    question: 'Automatiser une tâche',
    keywords: /automat|workflow|agent|repet|relanc|factur|process|trier|classer|tableau/,
    text: 'Pour des demandes que vous classez à la main, définissez vos catégories et vos exceptions. Testez le tri sur des exemples et gardez une validation humaine pour les cas ambigus. Vous pouvez ainsi passer plus de temps sur les demandes qui méritent votre attention.',
    link: ['#work', 'Explorer les offres']
  },
  training: {
    question: 'Se former à l’IA',
    keywords: /form[ae]|tutorat|certif|appren|atelier|equipe|cours/,
    text: 'Apportez une tâche et un exemple que vous pouvez partager. On repère le blocage, on teste une méthode et vous refaites vous-même l’étape décisive. Vous repartirez en sachant quoi vérifier la prochaine fois.',
    link: ['#formation-ia', 'Voir la formation IA']
  },
  contact: {
    question: 'Préparer mon premier essai',
    keywords: /contact|joindre|whatsapp|rdv|rendez.vous|alexandre|devis/,
    text: 'Une phrase suffit. « Tous les vendredis, je passe du temps sur… et j’aimerais pouvoir… » Ce point de départ aide à décider quoi tester et comment savoir si ça marche.',
    link: ['#contact', 'Décrire ma tâche']
  },
  start: {
    question: 'Par où commencer ?',
    keywords: /commenc|debut|demarr|conseil|par ou/,
    text: 'Choisissez une tâche que vous faites chaque semaine. Notez sa durée habituelle, essayez une méthode sur un exemple, puis comparez le temps total, relecture comprise.',
    link: ['#statement', 'Voir la méthode']
  }
};

/**
 * « Quoi de neuf » : ce qui change pour l'athlète, version par version, la
 * plus récente d'abord. Une entrée par livraison visible, écrite pour
 * l'athlète (pas de détail technique ni d'administration).
 */

export interface Release {
  version: string
  /** AAAA-MM-JJ */
  date: string
  title: string
  items: string[]
}

export const RELEASES: Release[] = [
  {
    version: '1.163.0',
    date: '2027-01-01',
    title: 'Des pages qui s’ouvrent tout de suite',
    items: [
      'Revenir sur une page l’affiche immédiatement ; les chiffres se mettent à jour juste après.',
      '« Cette semaine » : le temps de ton programme et celui de tes séances en plus sont maintenant séparés.',
    ],
  },
  {
    version: '1.162.0',
    date: '2027-01-01',
    title: 'Le coach travaille ton point faible',
    items: [
      'Page du coach → « Ta priorité » : ce qui te limite le plus pour ta prochaine course, d’après tes sorties. Les séances qui le travaillent reviennent plus souvent, sans séance dure en plus.',
      'Après chaque semaine allégée, le bilan de ton bloc : ce qui progresse, ce qui stagne, et ce qui change ensuite.',
    ],
  },
  {
    version: '1.161.0',
    date: '2027-01-01',
    title: 'Ton niveau et ta fatigue comptent vraiment',
    items: [
      'Profil sportif → « Ta semaine type » : ton niveau règle le départ du plan et du renfo, ta tolérance à la fatigue règle tes semaines allégées. Chaque choix est expliqué.',
      'Le coach te propose de les changer quand tes semaines le montrent, comme pour ta VMA. Rien ne bouge sans ton accord.',
    ],
  },
  {
    version: '1.160.0',
    date: '2027-01-01',
    title: 'Un dessin au fond des cartes foncées',
    items: [
      'Chaque page a son motif léger : relief pour les courses, pouls pour ta forme, disques pour le renfo, soleil pour la météo…',
      'Une seule carte foncée par page, la plus importante. « Ajouter une séance » a retrouvé des champs et un bouton bien lisibles.',
    ],
  },
  {
    version: '1.159.0',
    date: '2027-01-01',
    title: 'Scanne ton matériel, garde tes factures',
    items: [
      'Matériel → « Ajouter » → « Scanner le code-barres » : marque, modèle et catégorie se remplissent quand l’article est connu.',
      'Ajoute la facture en photo ou en PDF : elle est chiffrée et rangée dans Mes documents.',
    ],
  },
  {
    version: '1.158.2',
    date: '2027-01-01',
    title: 'Des dessins d’exercices fidèles au geste',
    items: [
      'Gainages latéraux, coquillage, abduction couchée et marche latérale sont redessinés : bon appui, bonne position, et l’élastique là où il faut.',
      'Tous les exercices vus de face ont les pieds à plat et des genoux et des coudes naturels.',
    ],
  },
  {
    version: '1.158.0',
    date: '2027-01-01',
    title: 'Des exercices plus beaux et plus vivants',
    items: [
      'Tous les exercices sont redessinés : un personnage plus réaliste, le muscle qui gonfle à l’effort, et de vrais rebonds sur les sauts et les gammes.',
      'En séance guidée, le dessin passe en grand et le chrono devient un anneau qui se vide.',
    ],
  },
  {
    version: '1.157.0',
    date: '2027-01-01',
    title: 'Des séances de VMA et de seuil mieux construites',
    items: [
      'Fractions courtes en début de préparation, plus longues à l’approche de la course, et la forme change vraiment d’une semaine à l’autre.',
      'Toutes les pages ont les mêmes marges, les mêmes titres, les mêmes boutons et les mêmes messages.',
    ],
  },
  {
    version: '1.156.1',
    date: '2026-12-31',
    title: 'Ta semaine comptée plus justement',
    items: [
      'Un renfo fait en séance guidée compte « en plus », il ne gonfle plus ton programme, et « Sous la cible » n’apparaît plus quand tu n’as rien manqué.',
      'La page Rappels redevient une simple liste, sans carte foncée.',
    ],
  },
  {
    version: '1.156.0',
    date: '2026-12-31',
    title: 'L’essentiel de chaque page en foncé',
    items: [
      'Sur chaque page, la carte la plus importante passe en foncé : ta semaine dans le Plan, ta séance du jour, tes kilomètres, ta forme du jour, tes meilleurs temps…',
      'Mes documents commence par « Tes papiers » : où en sont ton PPS, ta licence, ta pièce d’identité et ta personne à prévenir.',
    ],
  },
  {
    version: '1.155.0',
    date: '2026-12-31',
    title: 'Une pastille pour tes rappels',
    items: [
      'Un rappel qui a sonné met une pastille orange sur « Rappels » dans le menu, et s’affiche en tête de la page tant que tu ne l’as pas vu.',
    ],
  },
  {
    version: '1.154.4',
    date: '2026-12-31',
    title: 'Une seule carte pour tes tests',
    items: [
      'L’ancienne carte « Test physiologique » d’Aujourd’hui disparaît : tes tests de terrain sont proposés par la carte « Ton test », au bon moment de ta semaine.',
    ],
  },
  {
    version: '1.154.0',
    date: '2026-12-31',
    title: 'Le coach se méfie d’une FC douteuse',
    items: [
      'Quand ta montre perd ton cœur ou lit ta cadence à sa place, le débrief laisse la FC de côté et juge ta séance à l’allure, sans faux « trop intense ».',
    ],
  },
  {
    version: '1.153.0',
    date: '2026-12-30',
    title: 'Des pages plus courtes sur téléphone',
    items: [
      'Recherche et CoachIA montent du bas, comme les autres volets ; la recherche des sorties passe par la recherche générale.',
      'Onglets « À venir / Passées » sur Courses et Rappels, « Cette semaine / Historique / Mes séances » sur Renfo, « Tes temps » sur toute la largeur.',
    ],
  },
  {
    version: '1.152.3',
    date: '2026-12-30',
    title: 'Séances de renfo plus claires',
    items: [
      'Une seule carte « Ton matériel » sur une séance de renfo : ta montre y est rappelée, les chaussures ont disparu.',
      'La forme du jour dit « Récupération de ta montre » quand ta montre n’est pas une COROS.',
    ],
  },
  {
    version: '1.152.2',
    date: '2026-12-30',
    title: 'Petite correction',
    items: [
      'Une séance enregistrée en « GPS Cardio » sur ta montre COROS s’appelle « Cardio extérieur » et n’est plus lue comme une sortie d’endurance.',
    ],
  },
  {
    version: '1.152.0',
    date: '2026-12-30',
    title: 'Ton matériel dans tes séances de renfo',
    items: [
      'Sur une séance de renfo, choisis le matériel que tu prends, plusieurs objets possibles, et ajoute-en un sans quitter la séance.',
      'Le mot du coach d’Aujourd’hui reprend sa décision du jour et tes mesures à surveiller : touche la carte pour lire l’analyse.',
    ],
  },
  {
    version: '1.151.3',
    date: '2026-12-30',
    title: 'Le bonhomme des muscles redessiné',
    items: [
      'Plus détaillé et plus lisible, de face et de dos, partout où il s’affiche : fin de séance, page d’un renfo, page Renfo et fiche d’un exercice.',
      'Le bouton pour remonter ressort mieux en mode nuit, et un renfo fait montre la FC moyenne et les calories au lieu de la distance.',
    ],
  },
  {
    version: '1.151.1',
    date: '2026-12-30',
    title: 'Petites retouches',
    items: [
      'La carte de ta prochaine course dans Nutrition se dessine pendant le calcul des quantités.',
    ],
  },
  {
    version: '1.151.0',
    date: '2026-12-30',
    title: 'Supprimer une séance en plus',
    items: [
      'Une séance en plus ajoutée par erreur ou en double se supprime en bas de sa page ; sa sortie reste dans tes Activités.',
      'Ta séance de renfo guidée reçoit la sortie de ta montre, même déjà mise sur une séance en plus : les deux sont réunies.',
    ],
  },
  {
    version: '1.150.2',
    date: '2026-12-30',
    title: 'Progression et renfo fait plus lisible',
    items: [
      'La page « Mon niveau » s’appelle maintenant « Progression ».',
      'Un renfo fait en séance guidée montre d’abord ce que tu as fait : muscles, échauffement et exercices.',
    ],
  },
  {
    version: '1.150.1',
    date: '2026-12-30',
    title: 'Mon niveau se dessine en chargeant',
    items: [
      'Chaque carte de Mon niveau montre sa forme pendant le chargement, au lieu d’apparaître d’un coup.',
    ],
  },
  {
    version: '1.150.0',
    date: '2026-12-30',
    title: 'Mon niveau, une page pour ta course',
    items: [
      'Tes allures, tes temps, ton endurance, ta montée, ta régularité et ta progression ont leur page, dans Suivre.',
      'Forme est plus courte : elle garde ta récupération, ton sommeil et ta charge au quotidien.',
    ],
  },
  {
    version: '1.149.1',
    date: '2026-12-30',
    title: 'Des pages qui se dessinent en chargeant',
    items: [
      'Pendant le chargement, chaque page montre déjà la forme de ses cartes, comme Aujourd’hui, au lieu d’une barre sur une page vide.',
      'Les Notifications n’affichent plus « Tout est lu » avant d’avoir lu tes messages.',
    ],
  },
  {
    version: '1.149.0',
    date: '2026-12-30',
    title: 'Ton renfo dans le Plan',
    items: [
      'Une séance de renfo, de muscu ou de HIIT faite en guidé arrive dans ton Plan du jour, faite.',
      'Tu peux ensuite lui associer la sortie de ta montre : elle garde ses exercices et reçoit durée, FC et calories.',
    ],
  },
  {
    version: '1.148.5',
    date: '2026-12-30',
    title: 'Plus lisible, en clair comme en sombre',
    items: [
      'En mode sombre, les boutons de suppression et les liens « Déconnecter partout » et « Supprimer mon compte » se lisent enfin bien.',
      'Les boutons d’action restants passent en pilule, et les textes des cartes sombres ont la même teinte partout.',
    ],
  },
  {
    version: '1.148.4',
    date: '2026-12-30',
    title: 'Encore plus d’homogénéité',
    items: [
      'Les choix de vue (périodes de Forme, Plan, Bibliothèque, Journal) ont tous la même forme.',
      'Les derniers boutons carrés passent en pilule, et les cartes et titres reprennent la même taille partout.',
    ],
  },
  {
    version: '1.148.3',
    date: '2026-12-30',
    title: 'Le même halo sur les cartes sombres',
    items: [
      'Toutes les grandes cartes sombres ont le halo bleu de la carte des Notifications ; connexion, création de compte et bienvenue reprennent la forme des autres pages.',
      'Les messages d’erreur se ressemblent partout et proposent « Réessayer » quand un chargement rate.',
    ],
  },
  {
    version: '1.148.2',
    date: '2026-12-30',
    title: 'Volets en relief',
    items: [
      'Sur téléphone, les volets qui montent du bas ont une ombre et un bord clair en mode sombre : ils se détachent mieux de la page.',
    ],
  },
  {
    version: '1.148.1',
    date: '2026-12-30',
    title: 'Forme du jour en % dans le briefing',
    items: [
      'La notification du matin donne ta forme en pourcentage (« forme 93 % »), comme sur les pages.',
    ],
  },
  {
    version: '1.148.0',
    date: '2026-12-30',
    title: 'Volets par le bas et CoachIA qui se souvient',
    items: [
      'Sur téléphone, le détail monte du bas de l’écran, comme le menu « Plus ». « Comment j’ai construit ta semaine » passe dans une bulle à côté des flèches du Plan.',
      'CoachIA reprend la discussion d’une séance, d’une sortie ou d’une course quand tu la rouvres, et il lit les étapes, les tours de ta montre et le débrief.',
    ],
  },
  {
    version: '1.147.2',
    date: '2026-12-30',
    title: 'Filtres et interrupteurs harmonisés',
    items: [
      'Les filtres d’Activités, de Matériel, de Budget et des messages ont la même forme, les interrupteurs des Réglages aussi.',
      'Réglages, Administration et Documentation : chaque rubrique s’affiche comme les autres pages, sans grand cadre autour.',
    ],
  },
  {
    version: '1.147.1',
    date: '2026-12-29',
    title: 'Pages encore plus régulières',
    items: [
      'Les grandes cartes sombres en tête de page ont toutes la même forme, les titres de cartes la même taille.',
      'Les choix d’affichage du Plan et de la Bibliothèque se ressemblent, les pages vides aussi.',
    ],
  },
  {
    version: '1.147.0',
    date: '2026-12-29',
    title: 'Ta séance, plus lisible',
    items: [
      'En haut, le cœur de la séance en grand avec sa cible, la récup et le dessin ; dessous, une ligne courte par étape.',
      'Touche une étape pour son détail : repère de la montre, déroulé numéroté, autres repères et comment faire. Même présentation dans la Bibliothèque.',
    ],
  },
  {
    version: '1.146.3',
    date: '2026-12-29',
    title: 'Pages plus régulières',
    items: [
      'Mêmes espaces entre les cartes et mêmes boutons arrondis sur toutes les pages ; le % de la forme du jour passe sous le chiffre.',
      'Pendant un chargement, la forme du contenu apparaît au lieu du mot « Chargement… ».',
    ],
  },
  {
    version: '1.146.2',
    date: '2026-12-29',
    title: 'Les mêmes cartes partout',
    items: [
      'Toutes les pages et les panneaux reprennent le style des cartes d’Aujourd’hui : mêmes arrondis, marges et titres.',
      'La forme du jour s’affiche en % dans l’anneau.',
    ],
  },
  {
    version: '1.146.1',
    date: '2026-12-29',
    title: 'Aujourd’hui plus clair',
    items: [
      'Les cartes d’Aujourd’hui sont plus compactes, avec une info clé et une seule action chacune.',
      'Si le coach ne répond pas, la page le dit et te propose de réessayer.',
    ],
  },
  {
    version: '1.146.0',
    date: '2026-12-29',
    title: 'Ta vitesse en montée',
    items: [
      'Nouvelle carte « Ta montée » dans Forme : à quelle vitesse tu prends du dénivelé selon la pente et ton cœur.',
      'Elle dit aussi si tu montes plus vite qu’avant à cœur égal, dès 3 sorties vallonnées récentes.',
    ],
  },
  {
    version: '1.145.2',
    date: '2026-12-29',
    title: 'Des messages plus justes',
    items: [
      'Une sortie encore en cours n’est plus annoncée avec une distance partielle : le message attend qu’elle soit finie.',
      'La fraîcheur dit quand elle est mesurée, et une course de préparation abordée frais n’est plus dite « un peu fatiguée ».',
    ],
  },
  {
    version: '1.145.1',
    date: '2026-12-29',
    title: 'Bonjour, bon après-midi, bonsoir',
    items: [
      'Le titre d’Aujourd’hui te salue selon le moment de la journée.',
    ],
  },
  {
    version: '1.145.0',
    date: '2026-12-29',
    title: 'Se préparer à l’horaire de sa course',
    items: [
      'Course de nuit, départ très tôt ou aux heures chaudes : le coach te dit quelles sorties longues faire à la même heure, et comment.',
      'Ta montre n’annonce plus une « ancienne copie » pour une séance que tu as déjà faite dans la journée.',
    ],
  },
  {
    version: '1.144.0',
    date: '2026-12-29',
    title: 'Une appli plus fluide',
    items: [
      'La page se dessine tout de suite pendant le chargement, et les pages principales s’ouvrent sans attendre.',
      'Une page ouverte depuis le menu commence en haut, le retour te remet où tu étais ; exports et e-mails se préparent en arrière-plan.',
    ],
  },
  {
    version: '1.143.4',
    date: '2026-12-29',
    title: 'Connexion mieux protégée',
    items: [
      'Ton compte se bloque 15 minutes après 10 codes faux, même tapés depuis plusieurs appareils.',
      'Importer des sorties ne ralentit plus l’application pendant l’import.',
    ],
  },
  {
    version: '1.143.3',
    date: '2026-12-29',
    title: 'Cartes plus solides sur iPhone',
    items: [
      'Quitter une carte juste après un zoom ne fait plus planter l’application.',
    ],
  },
  {
    version: '1.143.2',
    date: '2026-12-29',
    title: 'Repères : plus simple à poser',
    items: [
      'Toucher le tracé pose bien le repère (il ajoutait un point au tracé), et une descente a ses propres repères.',
    ],
  },
  {
    version: '1.143.1',
    date: '2026-12-29',
    title: 'Tes repères sur le parcours d’une course',
    items: [
      'Sur la page d’une course, « Ajouter des repères » ouvre sa trace : note un ravito non indiqué ou un point d’eau, ta montre te préviendra.',
    ],
  },
  {
    version: '1.143.0',
    date: '2026-12-29',
    title: 'Ta montre te prévient au pied de la côte',
    items: [
      'Pose des repères sur un parcours (début de côte, ravito, demi-tour) : ta montre COROS te prévient à leur approche.',
      'Une séance préparée sur une côte a déjà « Début côte » et « Haut côte ».',
    ],
  },
  {
    version: '1.142.3',
    date: '2026-12-29',
    title: 'La fraîcheur, partout pareille',
    items: [
      'La page du coach dit « Fraîcheur » comme Aujourd’hui, avec le même chiffre arrondi, et donne le score de sommeil en %.',
    ],
  },
  {
    version: '1.142.2',
    date: '2026-12-29',
    title: 'Les mêmes mots sur toutes les pages',
    items: [
      'Le bilan s’appelle « Bilan de la semaine dernière » sur la page du coach comme sur Aujourd’hui, et ta forme du jour y porte les mêmes mots.',
      'Une sortie encore en cours ne déclenche plus d’alerte : ses chiffres se complètent tout seuls à la synchro suivante.',
    ],
  },
  {
    version: '1.142.1',
    date: '2026-12-29',
    title: 'Encore plus d’orange là où il faut',
    items: [
      'La remarque « Ressenti et charge » passe en orange quand ton énergie ou ton bien-être baisse.',
      'Ta forme au jour J passe aussi en orange quand ta fraîcheur reste un peu juste.',
    ],
  },
  {
    version: '1.142.0',
    date: '2026-12-29',
    title: 'Ce qui sort de la norme, en orange',
    items: [
      'Partout, une mesure hors de ta plage habituelle s’affiche en orange, comme dans l’analyse du coach, panneaux compris.',
      '« Forme du jour » montre toujours la mesure à surveiller, ta charge des derniers jours comprise.',
    ],
  },
  {
    version: '1.141.1',
    date: '2026-12-29',
    title: 'Séance de côte : corrections',
    items: [
      'L’aller et le retour vers la côte passent maintenant de part et d’autre, au lieu de refaire le même chemin.',
      'Si le parcours échoue, tu peux valider de nouveau sans tout recommencer.',
    ],
  },
  {
    version: '1.141.0',
    date: '2026-12-28',
    title: 'Ta séance de côte validée en une fois',
    items: [
      'Un seul bouton allonge l’échauffement si besoin, enregistre le parcours, l’associe à ta séance et l’envoie dans COROS : chaque étape se coche en vert.',
      'Si ta montre a déjà la séance (après 20 h la veille), le GPX part tout de suite.',
    ],
  },
  {
    version: '1.140.0',
    date: '2026-12-28',
    title: 'Une séance du jour plus jolie',
    items: [
      'La carte de la séance du jour porte en fond le dessin de son sport, et le bilan dit « la semaine dernière ».',
      'Un échauffement que tu as allongé pour rejoindre une côte ne bouge plus quand ta semaine est refaite.',
    ],
  },
  {
    version: '1.139.0',
    date: '2026-12-28',
    title: 'Un aller et un retour à la bonne durée',
    items: [
      'Ta séance sur une côte : l’aller fait un détour pour durer ton échauffement, avec un peu de marge pour arriver avant la première répétition ; le retour prend un autre chemin.',
      'Côte trop loin ? Un bouton allonge l’échauffement de la séance (ta montre suit), puis le parcours est refait.',
    ],
  },
  {
    version: '1.138.0',
    date: '2026-12-28',
    title: 'Ta séance de côte, du départ au retour',
    items: [
      'Depuis une séance de côte, choisis la côte puis « Faire ma séance ici » : l’aller, les répétitions et le retour au lieu choisi, avec le temps total comparé au prévu.',
      '« Ouvrir le parcours » le met dans l’éditeur ; enregistré, il est associé à ta séance.',
    ],
  },
  {
    version: '1.137.2',
    date: '2026-12-28',
    title: 'Tu vois la recherche de pentes avancer',
    items: [
      '« Trouver une pente » affiche une barre de chargement pendant la recherche, et dit quand la carte en ligne prend le relais.',
    ],
  },
  {
    version: '1.137.1',
    date: '2026-12-28',
    title: 'Ta pente, directement depuis la séance',
    items: [
      'Une séance de côte affiche « Ta pente » : la pente et la longueur d’une répétition, et un bouton « Trouver une pente » qui les reprend, il ne reste qu’à choisir le lieu.',
      'Toucher une côte la montre sur la carte sans la bloquer : tu peux de nouveau zoomer.',
    ],
  },
  {
    version: '1.137.0',
    date: '2026-12-28',
    title: 'Trouve une pente près de chez toi',
    items: [
      'Navigation → « Trouver une pente » : choisis une pente (6 à 10 %…) et le coach te montre les côtes autour de toi, d’abord celles de tes sorties.',
      'Depuis une séance de côte, « Options » → « Trouver une pente » reprend sa pente et estime la longueur d’une répétition ; « M’y emmener » prépare le parcours.',
    ],
  },
  {
    version: '1.136.3',
    date: '2026-12-28',
    title: 'Le bilan de la semaine compte juste',
    items: [
      'Une séance que tu ajoutes toi-même (étirements, yoga…) n’apparaît plus dans « Cette semaine » du bilan comme une séance du programme.',
    ],
  },
  {
    version: '1.136.2',
    date: '2026-12-28',
    title: 'La bulle suit tes notifications',
    items: [
      'Quand une notification arrive sur ton appareil, la bulle de ta photo se met à jour tout de suite, sans recharger la page.',
    ],
  },
  {
    version: '1.136.0',
    date: '2026-12-28',
    title: 'Un site pour faire découvrir OpenCoach',
    items: [
      'Une page de présentation à partager à tes amis coureurs : ce que fait le coach, tes courses, le renfo, la navigation.',
      'Son bouton ouvre directement la demande d’invitation.',
    ],
  },
  {
    version: '1.135.1',
    date: '2026-12-27',
    title: 'Un coach qui ne se contredit plus',
    items: [
      'La sortie longue à viser avant une course est la même partout, celle que ton programme prévoit vraiment, et le coach te dit quand le délai l’oblige à viser moins.',
      'Le soir d’une sortie longue, ta forme du jour n’est plus plombée par la séance que tu viens de faire.',
    ],
  },
  {
    version: '1.135.0',
    date: '2026-12-27',
    title: 'Un débrief qui te situe',
    items: [
      'Après une séance, « Ta forme » la compare à tes séances d’avant et « Face à ta course » dit ce qu’il reste à construire.',
      'Le bilan de la semaine montre tes 4 dernières semaines et où tu en es face à ta prochaine course.',
    ],
  },
  {
    version: '1.134.0',
    date: '2026-12-27',
    title: 'Ta séance, étape par étape',
    items: [
      'Sous le débrief, chaque partie de ta séance face au programme : échauffement, chaque répétition, chaque récupération, retour au calme.',
      'Durée, distance, allure et FC comparées à ce qui était prévu, avec les kilomètres sortis de ta zone sur une sortie continue.',
    ],
  },
  {
    version: '1.133.0',
    date: '2026-12-27',
    title: 'Des débriefs plus justes',
    items: [
      'Le coach nomme ce qui a cloché sur une séance (écourtée, trop longue) et le bilan de la semaine reprend les vraies durées.',
      'Quand un jour d’entraînement saute (fête, absence), « Comment j’ai construit ta semaine » explique ce qui est gardé.',
    ],
  },
  {
    version: '1.132.4',
    date: '2026-12-27',
    title: 'Sorties et Plan plus rapides',
    items: ['La page d’une sortie, le comparateur et la page d’une séance s’affichent plus vite.'],
  },
  {
    version: '1.132.3',
    date: '2026-12-27',
    title: 'Une application plus légère',
    items: ['L’application s’ouvre plus vite sur ton téléphone, et « Tes passages » s’affichent plus vite sur la page d’une sortie.'],
  },
  {
    version: '1.132.2',
    date: '2026-12-27',
    title: 'Conseil de récupération quand tu déplaces une séance',
    items: ['À partir de 50 ans, un jour trop proche d’une autre séance dure est signalé et moins bien noté. Le choix reste le tien.'],
  },
  {
    version: '1.132.1',
    date: '2026-12-27',
    title: 'Repère juste pour la séance spécifique en trail',
    items: ['En trail, la séance spécifique indique de nouveau la fréquence cardiaque ou le ressenti, jamais une allure qu’elle n’a pas.'],
  },
  {
    version: '1.132.0',
    date: '2026-12-27',
    title: 'Plus de récupération après 50 ans',
    items: [
      'À partir de 50 ans, le coach laisse au moins 72 h entre deux séances dures, et rien de dur autour de la sortie longue.',
      'Il se sert de ta date de naissance : vérifie qu’elle est remplie dans ton profil.',
    ],
  },
  {
    version: '1.131.0',
    date: '2026-12-27',
    title: 'Séances à l’allure de ta course',
    items: [
      'Pour un semi ou un marathon sur route, le coach programme des blocs à l’allure de ton temps visé.',
      'Ta montre te guide à cette allure et le débrief juge chaque bloc.',
    ],
  },
  {
    version: '1.130.0',
    date: '2026-12-27',
    title: 'Renfo en option et souplesse avec équilibre',
    items: [
      'Le coach te propose une seconde séance de renfo de 20 min, à ajouter seulement si tu en as envie.',
      'Nouvelle séance « Souplesse et équilibre » : étirements doux et équilibre facile, chaque semaine.',
    ],
  },
  {
    version: '1.129.2',
    date: '2026-12-27',
    title: 'Des sorties qui ne s’allongent pas trop vite',
    items: [
      'Aucune sortie prévue ne dépasse de plus de 15 % ta plus longue du mois.',
      'Reprise et marche-course : on passe à l’étape suivante après une semaine faite.',
    ],
  },
  {
    version: '1.129.1',
    date: '2026-12-27',
    title: 'Marche-course et changement d’objectif',
    items: [
      'Une marche-course n’est plus remplacée par un footing continu dans « Changer la séance ».',
      'En changeant d’objectif, la semaine en cours garde son volume normal jusqu’au lundi.',
    ],
  },
  {
    version: '1.129.0',
    date: '2026-12-27',
    title: 'Reprendre, se remettre en forme, partir de zéro',
    items: [
      'Trois nouveaux objectifs dans le Plan : des footings courts qui s’allongent, sans séance dure au début.',
      'Partir de zéro : de la marche-course jusqu’à 30 minutes de course, guidée sur ta montre.',
    ],
  },
  {
    version: '1.128.0',
    date: '2026-12-27',
    title: 'Préparer un 5 km ou un 10 km',
    items: [
      'Nouveaux objectifs dans le Plan : un chrono en solo à la fin du bloc, préparé comme une course, qui estime ta VMA.',
      'Gagner en vitesse te propose un test de 6 minutes à la fin des huit semaines pour mesurer ton progrès.',
    ],
  },
  {
    version: '1.127.0',
    date: '2026-12-27',
    title: 'Un plan même sans course',
    items: [
      'Pas de course prévue ? Choisis ton objectif dans le Plan : Garder la forme ou Gagner en vitesse, d’autres arrivent bientôt.',
      'Le premier réglage se termine par ta course ou ton objectif.',
    ],
  },
  {
    version: '1.126.0',
    date: '2026-12-27',
    title: 'Un menu plus court',
    items: [
      'Sur ordinateur, Préparer, Suivre et Gérer s’ouvrent d’un clic, un seul à la fois : tout tient sans faire défiler le menu.',
      'Les boutons et les textes discrets sont plus lisibles, surtout en thème sombre.',
    ],
  },
  {
    version: '1.125.1',
    date: '2026-12-27',
    title: 'Rien ne t’échappe',
    items: [
      'Ce qui attend dans un sous-menu s’affiche aussi sur ta photo : tu le vois sans aller le chercher.',
    ],
  },
  {
    version: '1.125.0',
    date: '2026-12-27',
    title: 'Remonter d’un geste',
    items: [
      'Sur les pages longues, une flèche apparaît en bas à droite dès que tu descends : touche-la pour revenir en haut.',
      'Sur ordinateur, CoachIA est dans le menu, juste au-dessus de « Rechercher ».',
    ],
  },
  {
    version: '1.124.1',
    date: '2026-12-27',
    title: 'Les tractions vues de face',
    items: [
      'Les tractions et les tractions négatives se dessinent de face : mains écartées sur la barre, dos qui travaille des deux côtés.',
    ],
  },
  {
    version: '1.124.0',
    date: '2026-12-27',
    title: 'Des exercices plus vivants',
    items: [
      'Les personnages des exercices ont de vrais membres, des mains et des chaussures, et bougent plus naturellement : bras qui tournent, pied qui se soulève, descente plus lente que la montée.',
    ],
  },
  {
    version: '1.123.0',
    date: '2026-12-27',
    title: 'Ta montre et ton plan restent d’accord',
    items: [
      'Chaque soir, OpenCoach relit ta montre et te prévient si une séance n’y est pas au bon jour, n’a pas la bonne durée, ou s’il reste une ancienne copie à supprimer.',
      'Tes sorties COROS portent enfin leur vrai nom, celui de ta montre (« Endurance facile », « Sortie longue »…).',
    ],
  },
  {
    version: '1.122.4',
    date: '2026-12-27',
    title: 'Séance déplacée : ta montre suit',
    items: [
      'Une séance déplacée arrive au nouveau jour sur ta montre. COROS ne sait pas la déplacer : OpenCoach te dit de supprimer l’ancienne dans l’application COROS.',
    ],
  },
  {
    version: '1.122.3',
    date: '2026-12-27',
    title: 'La bonne durée sur ta montre',
    items: [
      'Une sortie longue envoyée à ta montre durait trop longtemps (2 h au lieu de 1 h 40) : la montre reçoit maintenant la même durée que le Plan.',
    ],
  },
  {
    version: '1.122.2',
    date: '2026-12-27',
    title: 'Les exercices dans la recherche',
    items: [
      'La loupe trouve aussi les exercices, même par un autre nom (« pull-up », « fente bulgare »), et ouvre leur fiche.',
      'Après avoir relié ou débranché ta montre, les menus des séances le savent tout de suite.',
    ],
  },
  {
    version: '1.122.1',
    date: '2026-12-27',
    title: 'Menu plus clair et recherche des exercices',
    items: [
      'Le menu « Plus » remplit ses lignes et ne garde qu’un point orange pour ce qui demande ton attention.',
      'Dans la Bibliothèque, chercher « traction » ou « pull-up » montre les exercices ; « Proposer un parcours » reprend toujours les chiffres de la séance.',
    ],
  },
  {
    version: '1.122.0',
    date: '2026-12-26',
    title: 'Ton renfo de la semaine',
    items: [
      'Sur la page Renfo, « Cette semaine » montre chaque séance : à faire, ou faite avec la sortie de ta montre.',
      'Une séance faite se partage en image, avec les muscles travaillés.',
    ],
  },
  {
    version: '1.121.0',
    date: '2026-12-26',
    title: 'Un menu sans défilement',
    items: [
      'Sur téléphone, « Plus » montre toutes les pages d’un coup d’œil, trois par ligne. Les bulles de notification s’effacent dès que tu as lu.',
      'Les séances de renfo se créent et se retrouvent sur la page Renfo ; la Bibliothèque y renvoie.',
    ],
  },
  {
    version: '1.120.0',
    date: '2026-12-26',
    title: 'Des exercices plus vivants',
    items: [
      'Les dessins des exercices bougent plus naturellement : la position à atteindre en transparence, la flèche qui suit le geste, une ombre qui suit les sauts ; les tractions sont redessinées.',
      'Cherche « fente bulgare » ou « pull-up » : l’exercice est retrouvé. Sur la page Renfo, touche un objet pour noter son poids ou sa résistance.',
    ],
  },
  {
    version: '1.119.0',
    date: '2026-12-26',
    title: 'Voir chaque exercice de ta séance',
    items: [
      'Touche l’œil d’un exercice dans une séance de renfo créée, composée, gardée ou déjà faite : sa fiche s’ouvre avec le dessin, les muscles et comment le faire.',
      'Après « trop facile » ou « trop dur », le coach change vraiment d’exercice pour sa version plus dure ou plus facile.',
    ],
  },
  {
    version: '1.118.0',
    date: '2026-12-26',
    title: 'Ton renfo s’ajuste à toi',
    items: [
      'Sans haltères, le coach écrit la charge maison dans la séance (pack d’eau, sac à dos) et propose la version sans charge en remplacement ; à la fin, dis si c’était trop facile ou trop dur.',
      'Note le poids de tes haltères et la résistance de tes élastiques : le coach te dit lequel prendre. Depuis la page Renfo, ton matériel et son prix rejoignent Matériel et Budget.',
    ],
  },
  {
    version: '1.117.0',
    date: '2026-12-26',
    title: '25 nouveaux exercices de renfo',
    items: [
      'Jambes surtout (squat bulgare, squat cosaque, leg curl à la serviette, coquillage, assis-debout sur chaise…), mais aussi dos, épaules et abdos, chacun avec sa version plus facile et plus dure.',
      'Nouveau matériel « Charge maison » : un pack d’eau ou un sac à dos chargé remplace les haltères.',
    ],
  },
  {
    version: '1.116.0',
    date: '2026-12-26',
    title: 'Le renfo en circuit',
    items: [
      'Chaque exercice une fois, puis on recommence le tour : 15 s de transition entre deux exercices, 1 min 30 de pause entre deux tours.',
      'En haut de l’écran, le tour et l’exercice où tu en es ; transitions et pauses sur fond gris.',
    ],
  },
  {
    version: '1.115.0',
    date: '2026-12-26',
    title: 'Une page Renfo rien qu’à toi',
    items: [
      'Menu « Renfo » : crée une séance, retrouve tes séances gardées, celles prévues au Plan et tout ton historique.',
      'Tes séances du mois, tes 8 dernières semaines et les muscles travaillés sur 30 jours.',
    ],
  },
  {
    version: '1.114.0',
    date: '2026-12-26',
    title: 'Des séances de renfo qui changent',
    items: [
      'Deux demandes identiques au coach ne donnent plus la même séance : il évite les exercices proposés juste avant.',
      'Cinq exercices de jambes sans matériel : squat pulsé, good morning, pont fessier tenu, ruade à quatre pattes, mollets sur une jambe.',
    ],
  },
  {
    version: '1.113.0',
    date: '2026-12-26',
    title: 'Ton matériel de renfo dans Matériel',
    items: [
      'Haltères, élastique, barre ou abonnement à la salle rejoignent Matériel (groupe « Renfo ») et leur prix va dans Budget.',
      'Sur ordinateur, « Rechercher » prend la place de « Documentation » en bas du menu ; la documentation reste dans le panneau du profil.',
    ],
  },
  {
    version: '1.112.0',
    date: '2026-12-26',
    title: 'Un renfo différent chaque semaine',
    items: [
      'Le coach compose le renfo de ton programme avec ton matériel, tes gênes et ce que tu as déjà fait : fini la même séance jambes.',
      'Indique ton matériel dans Bibliothèque → Exercices ; un exercice maîtrisé passe à sa version plus dure.',
    ],
  },
  {
    version: '1.111.0',
    date: '2026-12-26',
    title: 'Compose tes séances, garde-les',
    items: [
      '« Créer une séance de renfo » → « La composer moi-même » : tes exercices, tes séries, ton ordre.',
      '« Garder » range une séance dans « Mes séances » pour la refaire ; le coach varie les exercices d’après ce que tu as déjà fait.',
    ],
  },
  {
    version: '1.110.0',
    date: '2026-12-26',
    title: 'Crée ta séance de renfo',
    items: [
      'Bibliothèque → « Créer une séance de renfo » : durée, zones, objectif, et le coach la compose avec ton matériel.',
      'Remplace un exercice, demande une autre version, lance-la tout de suite ou ajoute-la à ton Plan.',
    ],
  },
  {
    version: '1.109.0',
    date: '2026-12-26',
    title: 'Le catalogue des exercices',
    items: [
      'Bibliothèque → Exercices : tous les exercices, filtrés par muscle, matériel et niveau, avec leurs versions plus faciles et plus dures.',
      'Indique ton matériel de renfo : c’est la première étape des séances créées sur mesure.',
    ],
  },
  {
    version: '1.108.0',
    date: '2026-12-26',
    title: 'Les messages importants par e-mail',
    items: [
      'Si aucun de tes appareils ne reçoit les notifications, ta séance de demain, ton programme et tes rappels arrivent par e-mail.',
      'Tu peux le couper dans Réglages → Notifications.',
    ],
  },
  {
    version: '1.107.0',
    date: '2026-12-26',
    title: 'Quoi de neuf',
    items: [
      'Après une mise à jour, cette carte te dit en quelques lignes ce qui a changé.',
      'Tout l’historique est rangé dans la Documentation, rubrique « Quoi de neuf ».',
    ],
  },
  {
    version: '1.105.0',
    date: '2026-12-26',
    title: 'Un problème ou une idée',
    items: [
      'Dans le panneau de ta photo, « Signaler un problème ou une idée » écrit directement à l’administrateur.',
      'Sa réponse arrive en notification et reste sous « Tes messages ».',
    ],
  },
  {
    version: '1.104.7',
    date: '2026-12-26',
    title: 'Sorties importées mieux nommées',
    items: [
      'Une sortie importée prend le nom inscrit dans le fichier, sinon le sport et l’heure (« Course du soir »).',
    ],
  },
  {
    version: '1.104.6',
    date: '2026-12-26',
    title: 'Fêtes respectées',
    items: [
      'Noël et le Nouvel An ne sont plus proposés pour déplacer une séance.',
    ],
  },
  {
    version: '1.104.0',
    date: '2026-12-26',
    title: 'Changer la sortie d’une séance',
    items: [
      'Une séance validée avec la mauvaise sortie se corrige : « Changer de sortie » sous la sortie associée.',
    ],
  },
  {
    version: '1.103.0',
    date: '2026-12-26',
    title: 'Tes premiers tests',
    items: [
      'Un nouveau compte reçoit son premier test (6 minutes) après deux sorties de préparation, puis un test de seuil dix jours plus tard.',
      'Les valeurs mesurées remplissent ton profil quand tu les valides, et servent dès le programme de la semaine suivante.',
    ],
  },
]

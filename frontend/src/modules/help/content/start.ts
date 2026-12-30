import { BookOpenText, Compass, Smartphone, Sparkles } from 'lucide-react'

import { RELEASES } from '../../whatsNew/releases'
import { releaseDay } from '../../whatsNew/whatsNew'

import type { HelpTopic } from '../types'


const group = 'Premiers pas'

export const START_TOPICS: HelpTopic[] = [
  {
    id: 'start',
    label: 'Bien démarrer',
    description: 'Les réglages à faire une seule fois, dans l’ordre.',
    group,
    icon: Compass,
    intro: 'OpenCoach prépare ton programme de course semaine par semaine, à partir de ton profil, de tes courses et des données de ta montre. Dix minutes de réglages suffisent pour commencer.',
    guides: [
      {
        title: 'Configurer OpenCoach',
        steps: [
          'Sur Aujourd’hui, carte « Pour bien démarrer » → « Fais ton premier réglage » : cinq étapes guidées (toi, ton cœur, ton allure, ta semaine, ton objectif). À la dernière, indique ta course (nom, date, distance, terrain) ou, sans course, choisis un objectif comme « Garder la forme ». Ce que tu ne connais pas est estimé : FC max selon ton âge, seuil et zones à partir d’elle, VMA à partir d’un temps de course récent. Tout se corrige ensuite dans Profil sportif.',
          'Réglages → COROS : connecte ta montre. Tes sorties et tes données de récupération arrivent ensuite toutes seules.',
          'Profil perso → Ton domicile, ou Réglages → Localisation : ta ville, pour la météo.',
          'Courses : ajoute la course qui compte le plus pour toi, en « Objectif principal ».',
          'Réglages → Notifications : active-les sur ton téléphone.',
          'Sur Aujourd’hui, la carte « Pour bien démarrer » coche chaque réglage fait et mène au suivant ; elle disparaît quand tout est prêt (la croix la masque).',
        ],
      },
      {
        title: 'Obtenir ton premier programme',
        steps: [
          'Ouvre le Plan et touche « Créer mon programme ». S’il manque un réglage dans ton profil sportif, la carte te dit lequel.',
          'Le programme commence aujourd’hui, ou lundi prochain si la semaine est presque finie.',
          'Ensuite, le dimanche soir à partir de 20 h, le coach fait le point et crée la semaine suivante.',
          'Chaque dimanche, il recommence : la nouvelle semaine tient compte de ce que tu as vraiment fait.',
        ],
      },
      {
        title: 'Une journée type',
        steps: [
          'Le matin : lis ta forme du jour et note ton ressenti.',
          'Fais ta séance avec la montre.',
          'Après la synchronisation, ouvre la séance, choisis ta sortie et touche « Valider la séance » : le débrief apparaît.',
        ],
      },
    ],
    tips: [
      'Sur téléphone, le détail monte du bas de l’écran ; sur PC, il s’ouvre à droite. Il se ferme par la croix, en touchant à côté, ou d’un geste : vers le bas sur téléphone, vers la droite sur PC.',
      'Après une semaine sans rien, le programme suivant arrive quand même, un peu plus léger. Après quatre semaines sans aucune activité, il s’arrête : touche « Créer mon programme » quand tu reprends.',
      'Plus ton profil est juste, plus les allures et les durées te correspondent.',
      'Le coach applique des règles fixes : ce n’est pas un avis médical. En cas de douleur ou de doute, consulte.',
    ],
    related: ['sport', 'coros', 'races', 'plan'],
  },
  {
    id: 'app',
    label: 'Installer et se repérer',
    description: 'Application sur le téléphone, menus, thème, hors ligne.',
    group,
    icon: Smartphone,
    intro: 'OpenCoach s’ouvre dans un navigateur et s’installe aussi comme une application sur ton téléphone.',
    guides: [
      {
        title: 'Installer sur iPhone',
        steps: [
          'Ouvre OpenCoach dans Safari.',
          'Touche le bouton Partager, puis « Sur l’écran d’accueil ».',
          'Ouvre OpenCoach depuis la nouvelle icône. Les notifications ne marchent sur iPhone que de cette façon.',
        ],
      },
      {
        title: 'Installer sur Android',
        steps: [
          'Ouvre OpenCoach dans Chrome.',
          'Touche ta photo, puis « Installer l’application ». Sinon : menu (trois points), puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».',
        ],
      },
    ],
    see: [
      ['Les 4 onglets', 'Coach (ta journée), Plan (ta semaine), Activités (tes sorties) et Forme (ta récupération).'],
      ['Toutes les pages', 'Les autres pages sont rangées en trois groupes : Préparer (courses, renfo, navigation, bibliothèque, météo), Suivre (analyse du coach, ressenti, bilan de l’année) et Gérer (matériel, nutrition, budget, rappels). Sur mobile, touche « Plus ». Sur ordinateur, touche un groupe dans le menu de gauche pour l’ouvrir : un seul reste ouvert à la fois, celui de la page où tu es s’ouvre tout seul, et un point orange sur un groupe fermé signale une alerte à l’intérieur. Menu réduit en icônes : touche l’icône du groupe, ses pages s’ouvrent dans une bulle.'],
      ['Aller au contenu', 'Au clavier, la première touche Tab fait apparaître « Aller au contenu » : il saute le menu et mène directement à la page.'],
      ['Pastilles du menu', 'À côté de Plan, « Auj. » quand une séance est encore à faire aujourd’hui. À côté d’Activités, le nombre de sorties arrivées depuis ta dernière visite de la page. À côté de Courses, les jours avant ta prochaine course (J-24). En orange : « À noter » à côté de Ressenti tant que ton ressenti du jour n’est pas rempli, à côté de Météo, une vigilance en cours aujourd’hui (orage, vent fort, chaleur…, pas la simple pluie), et à côté de Nutrition, le nombre de produits périmés ou qui périment bientôt. Sur téléphone, un point orange sur « Plus » signale une alerte rangée dans le volet.'],
      ['Ta photo', 'En haut à droite sur mobile, en bas du menu sur ordinateur : notifications, profil, réglages, thème et déconnexion. La pastille compte les notifications non lues.'],
      ['Titre OpenCoach', 'Sur ordinateur, touche-le pour réduire le menu en icônes, ou le rouvrir.'],
      ['Gestes de l’application installée', 'Tout en haut d’une page, tire-la vers le bas pour la rafraîchir. Glisse depuis le bord gauche de l’écran pour revenir à l’écran précédent. Retouche l’onglet de la page ouverte pour remonter en haut.'],
      ['Pas encore de compte', 'Les comptes se créent sur invitation : sur la page de connexion, « Demander une invitation ». Tu reçois ensuite un lien par e-mail, valable 7 jours, pour choisir ton PIN.'],
      ['Écran de bienvenue', 'À la première connexion sur un appareil, OpenCoach t’aide à l’installer comme une application puis à activer les notifications, et finit sur la Documentation. Les étapes déjà faites sont sautées ; « Plus tard » le ferme. Le bouton en haut de cette rubrique le rouvre.'],
      ['Un problème ou une idée', 'Dans le panneau de ta photo, « Signaler un problème ou une idée » : choisis le type, écris ton message, envoie. Seuls ton message, la page où tu étais et la version d’OpenCoach partent, aucune donnée d’entraînement. La réponse de l’administrateur arrive en notification et reste sous « Tes messages », dans le même panneau.'],
      ['Raccourcis de l’icône', 'Sur Android, un appui long sur l’icône d’OpenCoach ouvre directement Ressenti, Plan, Activités ou Courses.'],
    ],
    settings: [
      ['Thème', 'Clair, Sombre ou Auto (comme ton appareil), dans le panneau ouvert par ta photo.'],
    ],
    tips: [
      'Sans réseau, tu peux relire les dernières données enregistrées sur l’appareil ; un bandeau te le signale. Pour modifier quelque chose, il faut être en ligne.',
      'Les messages de l’application s’affichent en haut de l’écran. Une confirmation part toute seule ; une erreur reste jusqu’à ce que tu la fermes, avec la croix ou en la poussant vers le haut. « Réessayer » relance l’action quand c’est possible.',
      'Quand une nouvelle version est prête, un message propose « Actualiser ».',
      'Après 5 codes PIN faux, la connexion est bloquée 5 minutes. Après 10 codes faux sur ton identifiant, même depuis des appareils différents, ton compte est bloqué 15 minutes. Code oublié : un administrateur peut t’en donner un nouveau.',
      'Les actions qui sollicitent le serveur ou un service extérieur (synchros, envois à COROS, recherches d’adresse, imports) ont une limite par compte, large pour un usage normal. Si tu la dépasses, un message « Doucement » te dit combien de temps attendre.',
    ],
    related: ['start', 'notification-settings', 'profile'],
  },
  {
    id: 'whats-new',
    label: 'Quoi de neuf',
    description: 'Ce qui a changé, version par version.',
    group,
    icon: Sparkles,
    intro: 'Après une mise à jour, une carte « Quoi de neuf » apparaît sur Aujourd’hui avec ce qui a changé depuis ta dernière visite. Voici tout l’historique, le plus récent d’abord.',
    see: RELEASES.map(release => [`${release.title} · ${releaseDay(release.date)}`, `${release.items.join(' ')} (version ${release.version})`]),
    tips: [
      'La croix de la carte la range jusqu’à la prochaine nouveauté. Elle ne s’affiche pas à ta toute première visite.',
    ],
    related: ['app', 'start'],
  },
  {
    id: 'glossary',
    label: 'Les mots du coach',
    description: 'VMA, zones, charge, VFC… expliqués simplement.',
    group,
    icon: BookOpenText,
    intro: 'Les termes que tu croises dans OpenCoach, en une phrase chacun.',
    see: [
      ['VMA', 'Vitesse maximale aérobie : la vitesse la plus rapide que tu tiens environ 6 minutes. Elle sert à calculer tes allures.'],
      ['Zones Z1 à Z5', 'Cinq niveaux d’effort selon ta fréquence cardiaque : récupération, endurance, tempo, seuil, haute intensité.'],
      ['Endurance facile', 'Tu peux parler en faisant des phrases entières. C’est la base de presque toutes les semaines.'],
      ['SV1 (seuil 1)', 'La limite haute de l’effort facile : au-delà, la respiration s’accélère nettement.'],
      ['SV2 (seuil 2)', 'L’effort soutenu que tu tiens environ une heure. On l’appelle aussi seuil lactique.'],
      ['Allure ajustée', 'L’allure que tu aurais eue sur du plat avec le même effort.'],
      ['Effort (RPE)', 'Ta sensation de difficulté, de 1 (très facile) à 10 (maximal).'],
      ['D+ et D−', 'Les mètres montés et les mètres descendus.'],
      ['km-effort', 'La distance plus 1 km par tranche de 100 m de D+. Pratique pour comparer deux trails.'],
      ['VFC (ou HRV)', 'Les petites variations entre deux battements, mesurées la nuit. Nettement plus basse que d’habitude, c’est souvent un signe de fatigue.'],
      ['FC de repos', 'Tes battements par minute au calme. Plus haute que d’habitude, elle peut signaler fatigue ou maladie.'],
      ['Charge', 'Une note qui combine durée et intensité : plus c’est long ou dur, plus elle monte.'],
      ['Forme (CTL)', 'Ta charge moyenne sur environ 6 semaines : ton niveau de fond.'],
      ['Fatigue (ATL)', 'Ta charge moyenne sur environ 7 jours : la fatigue récente.'],
      ['VO2max', 'La quantité maximale d’oxygène que ton corps utilise à l’effort, estimée par la montre.'],
      ['Dérive cardiaque', 'Le cœur qui monte alors que l’allure ne change pas, en fin de sortie longue. Plus elle est basse, mieux tu tiens la durée.'],
    ],
    guides: [
      {
        title: 'Les phases de ton plan',
        steps: [
          'Fondation et Base : du volume facile, pour construire.',
          'Développement : on ajoute de l’intensité.',
          'Spécifique : des séances proches de ta course.',
          'Affûtage : moins de volume, pour arriver avec des jambes fraîches.',
          'Récupération : on laisse le corps encaisser.',
        ],
      },
    ],
    related: ['sport', 'health', 'plan'],
  },
]

"""Fiches d'exécution des exercices de renforcement.

Pour chaque exercice : comment le faire et l'erreur la plus fréquente.
Textes courts, affichés sous l'exercice dans la fiche de séance et dans
la bibliothèque. Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class ExerciseGuide:
    how: str
    avoid: str

    def describe(self) -> str:
        return f"{self.how} À éviter : {self.avoid}"


def _g(how: str, avoid: str) -> ExerciseGuide:
    return ExerciseGuide(how=how, avoid=avoid)


EXERCISE_GUIDES: dict[str, ExerciseGuide] = {
    # Jambes
    "Squat gobelet": _g(
        "Charge tenue contre la poitrine, pieds largeur d'épaules, descends hanches en arrière jusqu'aux cuisses parallèles.",
        "les genoux qui rentrent vers l'intérieur.",
    ),
    "Squat au poids du corps": _g(
        "Pieds largeur d'épaules, bras devant, descends lentement en gardant le buste fier.",
        "les talons qui décollent.",
    ),
    "Assis-debout sur chaise": _g(
        "Assis au bord d'une chaise, pieds à plat largeur de hanches : lève-toi sans t'aider des mains, puis rassieds-toi lentement en effleurant la chaise.",
        'te laisser tomber sur la chaise ou pousser sur les genoux avec les mains.',
    ),
    "Squat élastique": _g(
        "Debout sur l'élastique, poignées aux épaules : descends en squat, hanches en arrière, puis remonte en poussant dans les talons contre la résistance.",
        "laisser l'élastique tirer le buste vers l'avant.",
    ),
    "Squat bulgare": _g(
        "Dos à une chaise, pose le dessus du pied arrière sur l'assise, pied avant un grand pas devant : descends le genou arrière vers le sol, puis remonte en poussant dans le talon avant.",
        "le genou avant qui rentre vers l'intérieur ou un pied avant trop près de la chaise.",
    ),
    "Pistol assisté sur chaise": _g(
        "Debout devant une chaise, une jambe tendue devant toi : descends lentement sur une jambe jusqu'à t'asseoir, puis relève-toi sur la même jambe, bras devant pour l'équilibre.",
        "le talon qui décolle ou le genou qui rentre : garde une chaise plus haute tant que c'est le cas.",
    ),
    "Reverse Nordic (quadriceps)": _g(
        "À genoux, buste droit, cuisses à la verticale : penche-toi lentement en arrière d'un bloc, des genoux à la tête, puis reviens en serrant les fessiers.",
        'casser au niveau des hanches ou descendre plus loin que tu ne peux remonter.',
    ),
    "Squat cosaque": _g(
        "Pieds très écartés : descends sur une jambe en gardant l'autre tendue, pointe vers le haut, puis passe de l'autre côté en restant bas.",
        'décoller le talon de la jambe pliée ou arrondir le dos.',
    ),
    "Fente arrière avec montée de genou": _g(
        "Fente arrière, puis en remontant amène le genou arrière devant toi jusqu'à la hanche, comme une foulée, et tiens une seconde en équilibre.",
        'te relever en penchant le buste en arrière.',
    ),
    "Fente isométrique": _g(
        'En position de fente, genou arrière à quelques centimètres du sol : tiens la position, buste droit, poids sur la jambe avant.',
        'poser le genou arrière ou laisser le genou avant dépasser loin devant le pied.',
    ),
    "Leg curl glissé (serviette)": _g(
        'Sur le dos, talons sur une serviette (sol lisse), bassin levé en pont : tends lentement les jambes en faisant glisser les talons, puis ramène-les sans reposer le bassin.',
        'laisser retomber le bassin pendant le mouvement.',
    ),
    "Pont fessier élastique": _g(
        "Élastique au-dessus des genoux, sur le dos pieds à plat : monte le bassin en écartant légèrement les genoux contre l'élastique, puis redescends lentement.",
        'laisser les genoux se rapprocher en montant.',
    ),
    "Abduction couchée": _g(
        "Allongé sur le côté, jambes tendues dans l'axe du corps : monte la jambe du dessus d'un tiers, pointe du pied légèrement vers le bas, puis redescends lentement.",
        'basculer le bassin en arrière ou monter la jambe devant toi.',
    ),
    "Coquillage (clamshell)": _g(
        'Allongé sur le côté, genoux pliés, talons collés : ouvre le genou du dessus comme un coquillage sans bouger le bassin, puis referme lentement.',
        'faire rouler le bassin en arrière pour ouvrir plus grand.',
    ),
    "Marche latérale à l'élastique": _g(
        "Élastique autour des chevilles ou au-dessus des genoux, en demi-squat : fais de petits pas de côté en gardant l'élastique tendu, puis reviens dans l'autre sens.",
        "rapprocher les pieds au point de détendre l'élastique ou te redresser.",
    ),
    "Mollets assis lestés (soléaire)": _g(
        "Assis, pieds à plat, une charge sur les genoux (pack d'eau, sac, haltères) : monte les talons le plus haut possible, puis redescends lentement.",
        "faire des mouvements rapides et courts : monte jusqu'en haut à chaque fois.",
    ),
    "Développé élastique debout": _g(
        "Élastique accroché derrière toi à hauteur de poitrine, un pied devant : pousse les poignées devant toi jusqu'à tendre les bras, puis reviens lentement.",
        'cambrer le dos ou monter les épaules vers les oreilles.',
    ),
    "Écartés à l'élastique (pull-apart)": _g(
        "Debout, élastique tenu bras tendus devant toi à hauteur d'épaules : ouvre les bras sur les côtés en serrant les omoplates, puis reviens lentement.",
        'plier les coudes ou hausser les épaules.',
    ),
    "Tractions négatives": _g(
        "Monte au-dessus de la barre en sautant ou avec une chaise, menton au-dessus : descends le plus lentement possible jusqu'aux bras tendus.",
        "lâcher d'un coup en bas : la descente lente fait tout le travail.",
    ),
    "Tractions": _g(
        "Suspendu à la barre, mains un peu plus larges que les épaules : tire en ramenant les coudes vers les côtes jusqu'au menton au-dessus de la barre, puis redescends contrôlé.",
        "te balancer ou ne monter qu'à moitié.",
    ),
    "Face pull élastique": _g(
        "Élastique accroché à hauteur de visage : tire les mains vers ton front en ouvrant les coudes vers l'extérieur, puis reviens lentement.",
        'tirer avec les coudes bas ou cambrer le dos.',
    ),
    "Pompes piquées (épaules)": _g(
        'En V inversé, mains et pieds au sol, bassin haut : plie les coudes pour amener la tête vers le sol devant les mains, puis repousse.',
        "écarter les coudes à l'horizontale ou laisser retomber le bassin.",
    ),
    "Position creuse (hollow)": _g(
        'Sur le dos, bas du dos plaqué au sol : décolle épaules et jambes tendues, bras le long des oreilles, et tiens en forme de banane.',
        'laisser le bas du dos se décoller : plie les genoux pour rendre plus facile.',
    ),
    "Gainage latéral sur les genoux": _g(
        "Sur le côté, appui sur l'avant-bras et les genoux pliés : monte le bassin pour aligner genoux, hanches et épaules, et tiens.",
        'laisser tomber le bassin ou avancer les hanches.',
    ),
    "Crunch vélo": _g(
        "Sur le dos, mains derrière la tête : amène un coude vers le genou opposé en tendant l'autre jambe, puis change de côté lentement.",
        'tirer sur la nuque avec les mains ou aller trop vite.',
    ),
    "Nage au sol (swimmers)": _g(
        'À plat ventre, bras tendus devant : décolle légèrement bras et jambes, puis bats des jambes et des bras en petits mouvements alternés.',
        'relever la tête : le regard reste vers le sol.',
    ),
    "Squat pulsé": _g(
        "Descends en squat, puis remonte de 10 cm et redescends sans jamais te relever : petites pulsations, buste fier.",
        "remonter jambes tendues entre deux pulsations.",
    ),
    "Squat bulgare chargé": _g(
        "Pied arrière posé sur un banc, descends verticalement jusqu'à frôler le sol avec le genou arrière.",
        "le genou avant qui part vers l'intérieur.",
    ),
    "Squat sumo chargé": _g(
        "Pieds larges, pointes ouvertes, charge entre les jambes ; descends le dos droit.",
        "le dos qui s'arrondit en bas.",
    ),
    "Squats sautés": _g(
        "Quart de squat puis saut vertical, réception souple sur l'avant du pied, genoux fléchis.",
        "une réception jambes tendues et bruyante.",
    ),
    "Fentes arrière": _g(
        "Grand pas en arrière, les deux genoux à 90°, pousse sur le talon avant pour remonter.",
        "le buste qui bascule vers l'avant.",
    ),
    "Fentes latérales": _g(
        "Grand pas sur le côté, hanche en arrière sur la jambe fléchie, l'autre reste tendue.",
        "le genou fléchi qui dépasse loin devant le pied.",
    ),
    "Fentes sautées": _g(
        "Depuis la fente, saute et inverse les jambes en l'air, réception amortie.",
        "enchaîner trop vite au point de perdre l'alignement des genoux.",
    ),
    "Fentes marchées chargées": _g(
        "Haltères le long du corps, avance en fentes alternées, buste droit.",
        "des pas trop courts qui chargent le genou avant.",
    ),
    "Fentes marchées lentes (excentrique)": _g(
        "Descends chaque fente en 3 secondes, remonte normalement : c'est la descente qui travaille.",
        "se laisser tomber sur le genou arrière.",
    ),
    "Pont fessier": _g(
        "Dos au sol, pieds à plat près des fesses, monte le bassin en serrant les fessiers, 1 s en haut.",
        "cambrer le bas du dos au lieu de serrer les fessiers.",
    ),
    "Pont fessier tenu": _g(
        "Monte le bassin comme au pont fessier et tiens-le en haut, fessiers serrés, épaules et genoux alignés.",
        "laisser le bassin s'affaisser ou cambrer le bas du dos.",
    ),
    "Ruade à quatre pattes": _g(
        "À quatre pattes, genou plié à 90°, pousse le talon vers le plafond jusqu'à la cuisse à l'horizontale, puis reviens.",
        "creuser le dos pour monter plus haut.",
    ),
    "Pont fessier unipodal": _g(
        "Comme le pont fessier, une jambe tendue en l'air, bassin bien horizontal.",
        "le bassin qui penche du côté de la jambe levée.",
    ),
    "Hip thrust": _g(
        "Haut du dos sur un banc, charge sur les hanches, monte le bassin jusqu'à l'alignement épaules-genoux.",
        "pousser avec le bas du dos.",
    ),
    "Hip thrust unipodal": _g(
        "Haut du dos sur un banc, une seule jambe au sol, monte le bassin sans le faire pivoter.",
        "aller vite : contrôle chaque répétition.",
    ),
    "Mollets sur marche": _g(
        "Avant des pieds sur une marche, monte sur la pointe puis redescends talons sous la marche.",
        "rebondir en bas du mouvement.",
    ),
    "Mollets excentriques sur marche": _g(
        "Monte sur deux pieds, redescends sur un seul en 3 secondes, talon sous la marche.",
        "descendre d'un coup : la lenteur protège le tendon d'Achille.",
    ),
    "Mollets sur une jambe": _g(
        "Sur une marche, un seul pied posé, l'autre replié derrière : monte sur la pointe puis redescends talon sous la marche.",
        "rebondir en bas ou se pencher en avant.",
    ),
    "Mollets lestés": _g(
        "Haltères en main ou sac lesté, montées sur pointe amples sur une marche.",
        "plier les genoux pour tricher.",
    ),
    "Montées sur banc (step-up)": _g(
        "Pied entier sur le banc, monte en poussant sur la jambe du haut, redescends lentement.",
        "s'aider en poussant avec la jambe du bas.",
    ),
    "Step-up chargé": _g(
        "Haltères en main, monte sur un banc à hauteur de genou, contrôle la descente.",
        "un banc trop haut qui force à se pencher en avant.",
    ),
    "Descente de marche excentrique (step-down)": _g(
        "Sur une marche, descends lentement le talon libre vers le sol en fléchissant la jambe d'appui.",
        "le genou d'appui qui rentre vers l'intérieur.",
    ),
    "Good morning": _g(
        "Debout, bras croisés sur la poitrine, genoux souples : recule les hanches et penche le buste dos plat, puis remonte.",
        "arrondir le dos pour descendre plus bas.",
    ),
    "Soulevé de terre unipodal": _g(
        "Sur une jambe, penche le buste en tendant l'autre jambe derrière, dos plat, puis remonte.",
        "arrondir le dos pour aller plus bas.",
    ),
    "Soulevé de terre roumain": _g(
        "Jambes presque tendues, charge le long des cuisses, recule les hanches jusqu'à sentir les ischios.",
        "le dos qui s'arrondit ou la charge qui s'éloigne des jambes.",
    ),
    "Soulevé de terre roumain unipodal": _g(
        "Une jambe d'appui légèrement fléchie, l'autre part en arrière, bassin face au sol.",
        "le bassin qui s'ouvre sur le côté.",
    ),
    "Nordic hamstring (ischios)": _g(
        "À genoux, chevilles bloquées, laisse-toi tomber vers l'avant le plus lentement possible, rattrape-toi avec les mains.",
        "plier les hanches : le corps reste droit des genoux à la tête.",
    ),
    "Chaise isométrique": _g(
        "Dos contre un mur, cuisses parallèles au sol, genoux au-dessus des chevilles, tiens la position.",
        "bloquer la respiration.",
    ),
    "Bonds alternés": _g(
        "Foulées bondissantes longues, genou haut, réception sur l'avant du pied.",
        "les faire fatigué ou sur sol dur.",
    ),
    "Sauts sur un pied": _g(
        "Petits sauts rapides et toniques sur un pied, cheville active, genou légèrement fléchi.",
        "un appui qui s'écrase : arrête dès que la qualité baisse.",
    ),
    # Tronc
    "Gainage ventral": _g(
        "Sur les avant-bras, corps aligné des épaules aux chevilles, nombril rentré.",
        "les fesses trop hautes ou le dos qui se creuse.",
    ),
    "Gainage latéral": _g(
        "Sur un avant-bras, coude sous l'épaule, bassin haut, corps aligné.",
        "le bassin qui s'affaisse.",
    ),
    "Gainage latéral avec levée de jambe": _g(
        "En gainage latéral, monte et descends lentement la jambe du dessus.",
        "faire tourner le bassin vers l'avant.",
    ),
    "Gainage avec toucher d'épaule": _g(
        "En planche bras tendus, touche l'épaule opposée avec une main en alternance.",
        "le bassin qui se balance : écarte un peu les pieds.",
    ),
    "Gainage dynamique (planche-pompe)": _g(
        "Passe de la planche sur avant-bras à la planche bras tendus, une main après l'autre.",
        "les hanches qui roulent de gauche à droite.",
    ),
    "Dead bug": _g(
        "Sur le dos, bras et genoux en l'air, tends lentement le bras et la jambe opposés.",
        "le bas du dos qui décolle du sol.",
    ),
    "Bird dog": _g(
        "À quatre pattes, tends le bras et la jambe opposés, 2 s en position.",
        "lever trop haut et creuser le dos.",
    ),
    "Pallof press (élastique)": _g(
        "Élastique attaché sur le côté, mains contre la poitrine, pousse devant toi sans laisser le buste tourner.",
        "se pencher vers l'élastique.",
    ),
    "Superman": _g(
        "À plat ventre, décolle bras et jambes quelques centimètres, regard vers le sol.",
        "lever la tête et forcer sur la nuque.",
    ),
    "Mountain climbers": _g(
        "En planche bras tendus, ramène les genoux vers la poitrine en alternance, rythme soutenu.",
        "les fesses qui remontent.",
    ),
    "Rotations russes": _g(
        "Assis, buste incliné en arrière, pieds au sol ou décollés, tourne les épaules d'un côté à l'autre.",
        "bouger seulement les bras sans tourner le buste.",
    ),
    # Haut du corps
    "Pompes": _g(
        "Mains un peu plus larges que les épaules, corps gainé, poitrine jusqu'à frôler le sol.",
        "les coudes très écartés à 90° du corps.",
    ),
    "Pompes (sur les genoux si besoin)": _g(
        "Comme une pompe, genoux au sol si nécessaire, mais toujours aligné des genoux à la tête.",
        "les fesses en l'air.",
    ),
    "Pompes explosives": _g(
        "Descente contrôlée puis poussée rapide pour décoller les mains.",
        "perdre le gainage à la réception.",
    ),
    "Dips sur chaise": _g(
        "Mains sur le bord d'une chaise, descends en pliant les coudes vers l'arrière, épaules basses.",
        "descendre trop bas au point de tirer sur les épaules.",
    ),
    "Dips": _g(
        "Entre deux appuis stables, descends jusqu'à coudes à 90°, buste légèrement penché.",
        "hausser les épaules vers les oreilles.",
    ),
    "Rowing élastique": _g(
        "Élastique devant toi, tire les coudes vers l'arrière en serrant les omoplates.",
        "tirer avec les bras en arrondissant le haut du dos.",
    ),
    "Rowing haltère unilatéral": _g(
        "Une main et un genou sur un banc, dos plat, tire l'haltère vers la hanche.",
        "tourner le buste pour monter la charge.",
    ),
    "Rowing inversé sous une table": _g(
        "Allongé sous une table solide, mains au bord, tire la poitrine vers la table, corps gainé.",
        "laisser le bassin s'affaisser.",
    ),
    "Rowing renegade (planche + rowing)": _g(
        "En planche sur des haltères, tire un haltère vers la hanche sans faire pivoter le bassin.",
        "des pieds trop serrés qui font basculer le corps.",
    ),
    "Tirage élastique buste penché": _g(
        "Buste penché à 45°, dos plat, tire l'élastique vers le nombril.",
        "se redresser pendant le tirage.",
    ),
    "Tirage bâtons à l'élastique (gestuelle trail)": _g(
        "Élastique attaché devant, reproduis la poussée alternée des bâtons, bras presque tendus.",
        "plier les coudes : la poussée vient des épaules et du dos.",
    ),
    "Y-T-W au sol (dos)": _g(
        "À plat ventre, bras en Y, puis en T, puis en W, pouces vers le ciel, en serrant les omoplates.",
        "décoller la poitrine en cambrant.",
    ),
    "Développé épaules léger": _g(
        "Debout, haltères légers à hauteur d'épaules, pousse vers le haut sans cambrer.",
        "creuser le bas du dos.",
    ),
    "Développé militaire haltères": _g(
        "Debout gainé, pousse les haltères au-dessus de la tête, bras alignés avec les oreilles.",
        "une charge trop lourde qui oblige à se cambrer.",
    ),
    "Curl biceps + extension triceps": _g(
        "Coudes collés au corps pour le curl, puis bras au-dessus de la tête pour l'extension.",
        "balancer le buste pour monter la charge.",
    ),
    # Bras et pectoraux (séances à la carte de la bibliothèque)
    "Curl biceps haltères": _g(
        "Debout, haltères le long du corps paumes vers l'avant, plie les coudes pour monter les haltères aux épaules, coudes collés au corps.",
        "balancer le buste ou avancer les coudes pour monter la charge.",
    ),
    "Curl marteau": _g(
        "Comme un curl, mais pouces vers le haut, haltères tenus comme un marteau ; monte et descends lentement.",
        "laisser les coudes partir vers l'avant.",
    ),
    "Extension triceps au-dessus de la tête": _g(
        "Un haltère tenu à deux mains au-dessus de la tête, descends-le derrière la nuque en pliant les coudes, puis tends les bras.",
        "écarter les coudes ou cambrer le bas du dos.",
    ),
    "Pompes serrées": _g(
        "Mains sous les épaules, presque jointes, coudes qui frôlent les côtes en descendant : les triceps poussent.",
        "écarter les coudes, qui ferait travailler les pectoraux à la place.",
    ),
    "Pompes inclinées": _g(
        "Mains sur un banc ou une chaise stable, corps droit des talons à la tête, poitrine vers le bord.",
        "les fesses en l'air ou le bassin qui s'affaisse.",
    ),
    "Pompes déclinées": _g(
        "Pieds posés sur une chaise, mains au sol, corps gainé : la poussée part du haut des pectoraux et des épaules.",
        "laisser le bas du dos se creuser.",
    ),
    "Développé couché au sol": _g(
        "Allongé sur le dos, genoux pliés, haltères au-dessus de la poitrine ; descends jusqu'à poser les coudes au sol, puis pousse.",
        "rebondir avec les coudes sur le sol.",
    ),
    "Écarté au sol": _g(
        "Allongé sur le dos, bras au-dessus de la poitrine, coudes un peu pliés : ouvre les bras en arc jusqu'au sol, puis referme.",
        "tendre complètement les bras ou prendre trop lourd : l'épaule souffre.",
    ),
    "Élévations latérales": _g(
        "Debout, haltères légers le long du corps, monte les bras sur les côtés jusqu'à l'horizontale, coudes un peu pliés.",
        "hausser les épaules ou monter au-dessus des épaules.",
    ),
    # Corps entier
    "Squat + développé (thruster léger)": _g(
        "Squat avec haltères aux épaules, et en remontant pousse-les au-dessus de la tête d'un seul mouvement.",
        "pousser avec les bras avant d'avoir fini de se relever.",
    ),
    "Thruster": _g(
        "Squat complet puis poussée des haltères au-dessus de la tête, la poussée des jambes lance les bras.",
        "le dos qui s'arrondit en bas du squat.",
    ),
    "Squat goblet + développé": _g(
        "Squat gobelet, puis une fois debout, développé de la charge au-dessus de la tête.",
        "cambrer pendant le développé.",
    ),
    "Fente arrière + rowing élastique": _g(
        "Fente arrière, et en remontant tire l'élastique vers toi en serrant les omoplates.",
        "perdre l'équilibre : ralentis le mouvement.",
    ),
    "Kettlebell swing": _g(
        "Recule les hanches, puis projette-les vers l'avant pour lancer la charge à hauteur de poitrine.",
        "soulever avec les bras ou faire un squat : c'est un mouvement de hanches.",
    ),
    "Montées de genoux": _g(
        "Sur place, genoux à hauteur de hanche, appuis rapides sur l'avant du pied, bras qui accompagnent comme en courant.",
        "te pencher en arrière ou poser les talons.",
    ),
    "Jumping jacks": _g(
        "Petit saut pieds écartés en levant les bras au-dessus de la tête, puis retour pieds joints, bras le long du corps. Sur l'avant du pied.",
        "atterrir talons d'abord ou plier le dos.",
    ),
    "Squat jacks": _g(
        "Petit saut pour écarter les pieds et descendre en squat, mains devant la poitrine, puis saut pour revenir pieds joints.",
        "laisser les genoux rentrer vers l'intérieur à la réception.",
    ),
    "Patineur": _g(
        "Bond sur le côté, réception sur une jambe genou fléchi, l'autre jambe croise derrière ; repars aussitôt de l'autre côté.",
        "te réceptionner jambe tendue ou genou vers l'intérieur.",
    ),
    "Pogo jumps": _g(
        "Petits sauts rapides sur l'avant du pied, jambes presque tendues, chevilles toniques : rebondis comme un ressort.",
        "poser les talons ou plier beaucoup les genoux.",
    ),
    "Fente avant": _g(
        "Grand pas en avant, les deux genoux à 90°, buste droit, puis pousse sur le pied avant pour revenir.",
        "le genou avant qui dépasse loin devant les orteils ou rentre vers l'intérieur.",
    ),
    "Burpees": _g(
        "Accroupi, mains au sol, pieds en arrière en planche, retour accroupi puis saut.",
        "laisser le dos se creuser en position de planche.",
    ),
}


def guide_for(name: str) -> ExerciseGuide | None:
    return EXERCISE_GUIDES.get(name.strip())

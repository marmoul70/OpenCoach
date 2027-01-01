/**
 * Registre des traitements (article 30 du RGPD), prérempli pour une instance
 * OpenCoach. À relire et compléter par le responsable : c'est un point de départ,
 * pas un avis juridique.
 */

import type { LegalInfo } from '../legal/legalContent'

export function registerText(info: LegalInfo, today = new Date()): string {
  const who = info.controller_name.trim() || '[nom du responsable]'
  const mail = info.contact_email.trim() || '[adresse de contact]'
  const day = today.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  return `Registre des traitements — OpenCoach
Établi le ${day}, à relire et compléter.

Responsable du traitement : ${who}
Contact : ${mail}

1. Finalité
Proposer un programme d'entraînement de course à pied et de trail, suivre la forme
et préparer les courses des athlètes inscrits sur ce serveur.

2. Personnes concernées
Les athlètes ayant un compte (sur invitation), et la personne à prévenir qu'un athlète
renseigne dans ses documents.

3. Données traitées
- Identification : prénom, nom, e-mail, identifiant, code PIN (empreinte scrypt).
- Profil : date de naissance, sexe, poids, taille, fréquences cardiaques, VMA, disponibilités.
- Données de santé (article 9) : fréquence cardiaque, variabilité cardiaque, sommeil,
  récupération, ressenti, douleurs, maladie, arrêts et reprises.
- Activités : sorties avec trace GPS, programme, débriefs.
- Facultatif : domicile, matériel, nutrition, budget, parcours, rappels, documents
  (pièce d'identité, licence, PPS, personne à prévenir : chiffrés), conversations CoachIA.

4. Base légale
Consentement explicite de l'athlète (articles 6.1.a et 9.2.a), recueilli à la création
du compte et à chaque nouvelle version des conditions (date et version gardées).

5. Destinataires
L'athlète lui-même ; le responsable pour l'administration et la réparation du service.
Sous-traitants et services tiers, seulement si la fonction est utilisée : COROS,
Intervals.icu, Open-Meteo, IGN (Géoplateforme), BRouter, OpenStreetMap (fonds et Overpass), Open Food Facts,
UPCitemdb et Open Products Facts (code-barres seul),
Anthropic (CoachIA, avec le compte de l'athlète), services de notification push
(Apple, Google, Mozilla), serveur d'e-mails, hébergeur du serveur, stockage des sauvegardes.

6. Transferts hors de l'Union européenne
Possibles selon les services reliés par l'athlète (COROS, Anthropic, notifications push).
[À préciser selon l'hébergement et les services utilisés.]

7. Durées de conservation
Tant que le compte existe ; effacement immédiat à la suppression du compte. Sauvegardes :
7 jours sur le serveur, [durée] sur la copie externe. Journal technique : 60 jours, masqué.

8. Mesures de sécurité
Accès par HTTPS, code PIN haché, sessions révocables, secrets et documents chiffrés
(Fernet), données lisibles par le seul compte du service, sauvegardes vérifiées chaque
nuit et exercice de restauration chaque semaine, copies externes chiffrées (AES-256-GCM),
isolement des comptes vérifié par des tests, limites de débit par compte.

9. Droits des personnes
Accès et portabilité (export dans le profil), rectification (dans l'application),
effacement (suppression du compte dans le profil), réclamation auprès de la CNIL.

Note : héberger des données de santé pour le compte d'autres personnes peut relever de
l'hébergement de données de santé (HDS, article L.1111-8 du Code de la santé publique).
Faire vérifier ce point par un juriste avant d'ouvrir le serveur au public.
`
}

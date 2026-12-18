"""Envoi des e-mails transactionnels OpenCoach."""

from __future__ import annotations

import logging
import smtplib
import ssl

from email.headerregistry import Address
from email.message import EmailMessage

from opencoach.database.session import SessionLocal
from opencoach.services.mail_settings import (
    MailNotConfiguredError,
    SmtpConfig,
    load_smtp_config,
)


logger = logging.getLogger(__name__)

SMTP_TIMEOUT_SECONDS = 20


def _connect(config: SmtpConfig) -> smtplib.SMTP:
    if config.security == "ssl":
        return smtplib.SMTP_SSL(
            config.host,
            config.port,
            timeout=SMTP_TIMEOUT_SECONDS,
            context=ssl.create_default_context(),
        )
    return smtplib.SMTP(
        config.host,
        config.port,
        timeout=SMTP_TIMEOUT_SECONDS,
    )


def send_email(
    config: SmtpConfig,
    *,
    recipient_email: str,
    subject: str,
    body: str,
    html: str | None = None,
    images: dict[str, bytes] | None = None,
) -> None:
    """Envoie un e-mail ; lève l'erreur SMTP d'origine.

    ``html`` : version mise en page, ``body`` restant le texte simple.
    ``images`` : PNG joints dans le message, repris dans la page par
    ``cid:<nom>``.
    """

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = Address(
        display_name=config.from_name,
        addr_spec=config.from_email,
    )
    message["To"] = recipient_email
    message.set_content(body)
    if html is not None:
        message.add_alternative(html, subtype="html")
        page = message.get_payload()[-1]
        for name, data in (images or {}).items():
            page.add_related(data, maintype="image", subtype="png", cid=f"<{name}>", filename=f"{name}.png")

    with _connect(config) as smtp:
        if config.security == "starttls":
            smtp.ehlo()
            # Certificat vérifié : le mot de passe ne part qu'au bon serveur.
            smtp.starttls(context=ssl.create_default_context())
        smtp.ehlo()
        if config.username and config.password:
            smtp.login(config.username, config.password)
        smtp.send_message(message)


def send_welcome_email(
    config: SmtpConfig,
    *,
    recipient_email: str,
    first_name: str,
    username: str,
) -> None:
    """Envoie l'identifiant OpenCoach après création du compte.

    Le code PIN n'est volontairement jamais transmis par e-mail.
    """

    display_name = first_name.strip() or "athlète"
    send_email(
        config,
        recipient_email=recipient_email,
        subject="Bienvenue sur OpenCoach",
        body=(
            f"Bonjour {display_name},\n\n"
            "Ton compte OpenCoach a bien été créé.\n\n"
            "Ton identifiant de connexion est :\n\n"
            f"{username}\n\n"
            "Conserve cet identifiant.\n"
            "Ton code PIN reste celui que tu as choisi "
            "lors de ton inscription.\n\n"
            "OpenCoach\n"
        ),
    )


def send_welcome_email_safely(
    *,
    recipient_email: str,
    first_name: str,
    username: str,
) -> bool:
    """Envoie le mail sans invalider un compte déjà créé."""

    try:
        with SessionLocal() as db:
            config = load_smtp_config(db)
        send_welcome_email(
            config,
            recipient_email=recipient_email,
            first_name=first_name,
            username=username,
        )

    except MailNotConfiguredError:
        logger.warning(
            "E-mail de bienvenue non envoyé : aucun serveur d'e-mails "
            "n'est configuré (Administration → E-mail)."
        )
        return False

    except Exception:
        logger.exception(
            (
                "Impossible d'envoyer l'e-mail "
                "de bienvenue OpenCoach à %s."
            ),
            recipient_email,
        )
        return False

    return True


def send_test_email(
    config: SmtpConfig,
    *,
    recipient_email: str,
) -> None:
    send_email(
        config,
        recipient_email=recipient_email,
        subject="Test OpenCoach",
        body=(
            "Bonjour,\n\n"
            "Cet e-mail confirme que le serveur d'envoi d'OpenCoach "
            "est bien configuré.\n\n"
            "OpenCoach\n"
        ),
    )


def describe_mail_error(exc: Exception) -> str:
    """Cause d'un échec d'envoi, en clair pour l'administrateur."""

    if isinstance(exc, smtplib.SMTPAuthenticationError):
        return "Le serveur refuse l'identifiant ou le mot de passe."
    if isinstance(exc, smtplib.SMTPSenderRefused):
        return "Le serveur refuse l'adresse d'expéditeur : vérifie qu'elle est autorisée chez ton fournisseur."
    if isinstance(exc, smtplib.SMTPRecipientsRefused):
        return "Le serveur refuse l'adresse du destinataire."
    if isinstance(exc, smtplib.SMTPNotSupportedError):
        return "Le serveur ne propose pas cette sécurité ou l'authentification : essaie un autre mode."
    if isinstance(exc, ssl.SSLCertVerificationError):
        return "Le certificat du serveur n'est pas valide pour cette adresse."
    if isinstance(exc, ssl.SSLError):
        return "Connexion sécurisée impossible : vérifie le port et le mode (587 STARTTLS, 465 SSL/TLS)."
    if isinstance(exc, TimeoutError):
        return "Le serveur ne répond pas : vérifie l'adresse, le port et le mode de sécurité."
    if isinstance(exc, smtplib.SMTPServerDisconnected):
        return "Le serveur a coupé la connexion : vérifie le port et le mode de sécurité."
    if isinstance(exc, smtplib.SMTPException):
        return "Le serveur a refusé l'envoi."
    if isinstance(exc, OSError):
        return "Serveur injoignable : vérifie son adresse et le port."
    return "Envoi impossible : vérifie la configuration."

import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from app.config import settings


class MailService:
    def _build_message(self, to: str, subject: str, html: str, text: str) -> MIMEMultipart:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{settings.MAIL_FROM_NAME} <{settings.MAIL_FROM}>"
        msg["To"] = to
        msg.attach(MIMEText(text, "plain", "utf-8"))
        msg.attach(MIMEText(html, "html", "utf-8"))
        return msg

    def _send(self, msg: MIMEMultipart, to: str) -> None:
        with smtplib.SMTP(settings.MAIL_HOSTNAME, settings.MAIL_PORT) as smtp:
            smtp.ehlo()
            if settings.MAIL_TLS:
                smtp.starttls()
                smtp.ehlo()
            if settings.MAIL_USERNAME:
                smtp.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
            smtp.sendmail(settings.MAIL_FROM, to, msg.as_string())

    def send_verification_email(self, email: str, token: str, base_url: str | None = None) -> None:
        base = base_url or settings.BASE_URL
        link = f"{base}/verify-email?token={token}"
        html = f"""
        <h2>Підтвердіть ваш email</h2>
        <p>Перейдіть за посиланням для підтвердження:</p>
        <p><a href="{link}">{link}</a></p>
        <p>Посилання дійсне 24 години.</p>
        """
        text = f"Підтвердіть email: {link}"
        msg = self._build_message(email, "АгроФорма — Підтвердження email", html, text)
        self._send(msg, email)

    def send_password_reset_email(self, email: str, token: str, base_url: str | None = None) -> None:
        base = base_url or settings.BASE_URL
        link = f"{base}/reset-password?token={token}"
        html = f"""
        <h2>Скидання пароля</h2>
        <p>Для скидання пароля перейдіть за посиланням:</p>
        <p><a href="{link}">{link}</a></p>
        <p>Посилання дійсне 1 годину.</p>
        """
        text = f"Скинути пароль: {link}"
        msg = self._build_message(email, "АгроФорма — Скидання пароля", html, text)
        self._send(msg, email)

    def send_invitation_email(self, email: str, org_name: str, token: str, role: str, base_url: str | None = None) -> None:
        base = base_url or settings.BASE_URL
        link = f"{base}/invitations/accept?token={token}"
        html = f"""
        <h2>Запрошення до {org_name}</h2>
        <p>Вас запрошено приєднатися до організації <strong>{org_name}</strong> з роллю <strong>{role}</strong>.</p>
        <p><a href="{link}">Прийняти запрошення</a></p>
        <p>Запрошення дійсне 7 днів.</p>
        """
        text = f"Прийняти запрошення до {org_name}: {link}"
        msg = self._build_message(email, f"АгроФорма — Запрошення до {org_name}", html, text)
        self._send(msg, email)

    def send_share_email(
        self,
        email: str,
        recipient_name: str,
        sharer_name: str,
        form_name: str,
        role: str,
        form_id: str,
        base_url: str | None = None,
    ) -> None:
        base = base_url or settings.BASE_URL
        link = f"{base}/forms/{form_id}"
        role_label = "Редагування" if role == "editor" else "Перегляд"
        html = f"""
        <h2>Вам надали доступ до форми</h2>
        <p>Привіт, {recipient_name}!</p>
        <p><strong>{sharer_name}</strong> поділився з вами формою <strong>«{form_name}»</strong>.</p>
        <p>Рівень доступу: <strong>{role_label}</strong>.</p>
        <p><a href="{link}" style="display:inline-block;padding:10px 20px;background:#2e7d32;color:#fff;border-radius:6px;text-decoration:none;font-weight:600;">Відкрити форму</a></p>
        <p style="color:#888;font-size:12px;">Або скопіюйте посилання: {link}</p>
        """
        text = f"{sharer_name} поділився формою «{form_name}» ({role_label}): {link}"
        msg = self._build_message(email, "АгроФорма — Вам надали доступ до форми", html, text)
        self._send(msg, email)

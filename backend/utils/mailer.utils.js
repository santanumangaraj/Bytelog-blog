import transporter from "../config/mailer.js";
import { ApiError } from "./ApiError.js";

/*
 * Sends the password-reset email.
 *
 * Preferred: Brevo's HTTPS API (BREVO_API_KEY). Plain HTTPS on port 443 works
 * on hosts that block SMTP ports (Render free tier blocks 25/465/587).
 * Fallback: classic SMTP via nodemailer (SMTP_HOST/SMTP_USER/SMTP_PASS).
 */

const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// "ByteLog <no-reply@example.com>"  ->  { name: "ByteLog", email: "no-reply@example.com" }
const parseSender = (value) => {
    const match = /^\s*(?:"?([^"<]*?)"?\s*)?<([^>]+)>\s*$/.exec(value || "");
    if (match) return { name: (match[1] || "ByteLog").trim() || "ByteLog", email: match[2].trim() };
    return { name: "ByteLog", email: String(value || "").trim() };
};

const buildContent = (resetUrl) => {
    const safeUrl = escapeHtml(resetUrl);
    return {
        subject: "Reset your ByteLog password",
        text:
            "We received a request to reset your ByteLog password. " +
            `Open this link to choose a new one (expires in 30 minutes):\n\n${resetUrl}\n\n` +
            "If you didn't request this, you can safely ignore this email.",
        html: `
            <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
                <h2 style="margin-bottom: 8px;">Reset your password</h2>
                <p>We received a request to reset your ByteLog password. This link expires in 30 minutes.</p>
                <p>
                    <a href="${safeUrl}"
                       style="display:inline-block;margin:16px 0;padding:10px 24px;background:#FF2DAA;color:#fff;border-radius:999px;text-decoration:none;font-weight:600;">
                        Reset Password
                    </a>
                </p>
                <p style="color:#666;font-size:13px;">
                    If you didn't request this, you can safely ignore this email — your password won't change.
                </p>
            </div>
        `,
    };
};

const sendViaBrevo = async (toEmail, content) => {
    const sender = parseSender(process.env.MAIL_FROM || process.env.SMTP_USER);

    if (!sender.email) {
        throw new ApiError(500, "MAIL_FROM is not set — it must be an address verified in Brevo");
    }

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "api-key": process.env.BREVO_API_KEY,
            "content-type": "application/json",
            accept: "application/json",
        },
        body: JSON.stringify({
            sender,
            to: [{ email: toEmail }],
            subject: content.subject,
            htmlContent: content.html,
            textContent: content.text,
        }),
        signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
        const detail = await response.text().catch(() => "");
        // Log the provider's reason server-side; never return it to the client.
        console.error(`Brevo email API error ${response.status}: ${detail.slice(0, 300)}`);
        throw new ApiError(502, "Could not send the email right now. Please try again later.");
    }
};

const sendEmail = async (toEmail, content) => {
    if (process.env.BREVO_API_KEY) {
        await sendViaBrevo(toEmail, content);
        return;
    }

    if (!transporter) {
        throw new ApiError(500, "Email sending is not configured on this server");
    }

    await transporter.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: toEmail,
        ...content,
    });
};

const sendPasswordResetEmail = (toEmail, resetUrl) => sendEmail(toEmail, buildContent(resetUrl));

const buildVerifyContent = (verifyUrl) => {
    const safeUrl = escapeHtml(verifyUrl);
    return {
        subject: "Verify your ByteLog email",
        text:
            "Welcome to ByteLog! Confirm your email address with this link (expires in 24 hours):\n\n" +
            `${verifyUrl}\n\nIf you didn't create an account, you can ignore this email.`,
        html: `
            <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
                <h2 style="margin-bottom: 8px;">Confirm your email</h2>
                <p>Welcome to ByteLog! Confirm your email address so you can publish. This link expires in 24 hours.</p>
                <p>
                    <a href="${safeUrl}"
                       style="display:inline-block;margin:16px 0;padding:10px 24px;background:#FF2DAA;color:#fff;border-radius:999px;text-decoration:none;font-weight:600;">
                        Verify Email
                    </a>
                </p>
                <p style="color:#666;font-size:13px;">If you didn't create an account, you can ignore this email.</p>
            </div>
        `,
    };
};

const sendVerificationEmail = (toEmail, verifyUrl) => sendEmail(toEmail, buildVerifyContent(verifyUrl));

export { sendPasswordResetEmail, sendVerificationEmail };

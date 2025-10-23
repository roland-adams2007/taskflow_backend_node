const nodemailer = require('nodemailer');
const mailConfig = require('../config/mail');

const transporter = nodemailer.createTransport({
    host: mailConfig.host,
    port: mailConfig.port,
    secure: mailConfig.secure,
    auth: {
        user: mailConfig.auth.user,
        pass: mailConfig.auth.pass,
    },
});

async function sendMail(to, subject, html) {
    try {
        const info = await transporter.sendMail({
            from: `"${process.env.MAIL_FROM_NAME}" <${mailConfig.auth.user}>`,
            to,
            subject,
            html,
        });


        return info;
    } catch (error) {

        throw error;
    }
}

module.exports = sendMail;

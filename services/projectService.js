// services/projectService.js
const sendMail = require('../utils/sendMail');

async function sendAddedProjectMail(email, project) {
    const projectLink = `${process.env.APP_URL}/projects/${project.id}`;
    const subject = `You've been added to a project: ${project.name}`;

    const html = `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Project Access Granted</title>
    </head>
    <body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background-color:#f5f5f7;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f5f5f7;padding:40px 20px;">
            <tr>
                <td align="center">
                    <table width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,0.07);overflow:hidden;">
                        
                        <!-- Header -->
                        <tr>
                            <td style="background:linear-gradient(135deg, #2d3748 0%, #1a202c 100%);padding:32px;text-align:center;">
                                <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:16px;">
                                    <div style="width:32px;height:32px;background-color:#3b82f6;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;">
                                        <span style="color:#ffffff;font-size:20px;font-weight:600;">📋</span>
                                    </div>
                                    <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:600;">TaskFlow</h1>
                                </div>
                            </td>
                        </tr>
                        
                        <!-- Content -->
                        <tr>
                            <td style="padding:40px 32px;">
                                <h2 style="margin:0 0 8px 0;color:#1a202c;font-size:28px;font-weight:600;">You've been added to a project! 🎉</h2>
                                <p style="margin:0 0 24px 0;color:#718096;font-size:16px;line-height:1.5;">
                                    You've been added to the project <strong>"${project.name}"</strong>.
                                </p>
                                
                                <!-- Features Box -->
                                <div style="background-color:#f7fafc;border-left:4px solid #3b82f6;padding:20px;margin:24px 0;border-radius:6px;">
                                    <p style="margin:0 0 12px 0;color:#2d3748;font-weight:600;font-size:14px;">What you can do now:</p>
                                    <ul style="margin:0;padding-left:20px;color:#4a5568;font-size:14px;line-height:1.8;">
                                        <li>View and collaborate on project tasks</li>
                                        <li>Track project progress and updates</li>
                                        <li>Communicate with team members</li>
                                    </ul>
                                </div>
                                
                                <!-- CTA Button -->
                                <table width="100%" cellpadding="0" cellspacing="0" style="margin:32px 0;">
                                    <tr>
                                        <td align="center">
                                            <a href="${projectLink}" 
                                               style="display:inline-block;padding:14px 32px;background-color:#3b82f6;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:16px;box-shadow:0 2px 4px rgba(59,130,246,0.3);">
                                                Go to Project
                                            </a>
                                        </td>
                                    </tr>
                                </table>
                                
                                <p style="margin:24px 0 0 0;color:#a0aec0;font-size:13px;line-height:1.6;">
                                    Or copy and paste this link into your browser:<br>
                                    <span style="color:#3b82f6;word-break:break-all;">${projectLink}</span>
                                </p>
                            </td>
                        </tr>
                        
                        <!-- Quick Tips -->
                        <tr>
                            <td style="padding:0 32px 32px 32px;">
                                <div style="background-color:#f0f9ff;border-left:4px solid #0369a1;padding:16px;border-radius:6px;">
                                    <p style="margin:0 0 8px 0;color:#075985;font-weight:600;font-size:13px;">💡 Quick Tips:</p>
                                    <ul style="margin:0;padding-left:20px;color:#075985;font-size:13px;line-height:1.6;">
                                        <li>Check the project dashboard for an overview</li>
                                        <li>Review existing tasks and deadlines</li>
                                        <li>Introduce yourself to the team in the comments</li>
                                        <li>Click "View Full Project Details" to see complete project information</li>
                                    </ul>
                                </div>
                            </td>
                        </tr>
                        
                        <!-- Footer -->
                        <tr>
                            <td style="background-color:#f7fafc;padding:24px 32px;text-align:center;border-top:1px solid #e2e8f0;">
                                <p style="margin:0 0 8px 0;color:#718096;font-size:13px;">
                                    © ${new Date().getFullYear()} TaskFlow. All rights reserved.
                                </p>
                                <p style="margin:0;color:#a0aec0;font-size:12px;">
                                    Questions? Contact us at support@taskflow.com
                                </p>
                            </td>
                        </tr>
                        
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    `;

    await sendMail(email, subject, html);
}

module.exports = {
    sendAddedProjectMail
};
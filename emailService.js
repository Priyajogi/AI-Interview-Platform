// server/emailService.js - OTP-ONLY VERSION
const nodemailer = require('nodemailer');
require('dotenv').config();

class EmailService {
    constructor() {
        this.transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.GMAIL_USER,
                pass: process.env.GMAIL_APP_PASSWORD
            }
        });

        // Verify transporter connection
        this.transporter.verify((error) => {
            if (error) {
                console.error('❌ Gmail connection failed:', error);
            } else {
                console.log('✅ Gmail email service initialized');
            }
        });
    }

    async sendPasswordResetOTP(email, otp, userName = 'User') {
        try {
            const mailOptions = {
                from: `"AI Interview Coach Security" <${process.env.GMAIL_USER}>`,
                to: email,
                subject: '🔐 Your Security Code: ' + otp + ' | AI Interview Coach',
                html: this.getPasswordResetOTPTemplate(userName, otp, email),
                text: `SECURITY ALERT: Password Reset Request\n\nHello ${userName},\n\nVerification Code: ${otp}\n\nThis code expires in 10 minutes.\n\nIf you didn't request this, please secure your account immediately.\n\nRegards,\nSecurity Team - AI Interview Coach`
            };

            const info = await this.transporter.sendMail(mailOptions);

            console.log(`✅ OTP email sent to: ${email}`);
            
            const previewUrl = nodemailer.getTestMessageUrl(info);
            if (previewUrl) console.log('🔍 Preview URL:', previewUrl);

            return { success: true, messageId: info.messageId, previewUrl: previewUrl || null };
        } catch (error) {
            console.error('❌ OTP email sending failed:', error);
            return { success: false, error: error.message };
        }
    }

getPasswordResetOTPTemplate(userName, otp, email) {
    const currentYear = new Date().getFullYear();
    
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <style>
            body { font-family: Arial, sans-serif; background: #f5f5f5; padding: 20px; }
            .email { max-width: 500px; margin: auto; background: white; padding: 30px; border-radius: 5px; }
            .header { text-align: center; border-bottom: 2px solid #eee; padding-bottom: 20px; margin-bottom: 30px; }
            .header h2 { color: #333; margin: 0; }
            .content { margin-bottom: 30px; }
            .code { text-align: center; font-size: 40px; font-weight: bold; letter-spacing: 10px; color: #d35400; margin: 30px 0; font-family: monospace; }
            .note { background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; }
            .footer { text-align: center; color: #999; font-size: 12px; margin-top: 30px; border-top: 1px solid #eee; padding-top: 20px; }
        </style>
    </head>
    <body>
        <div class="email">
            <div class="header">
                <h2>Password Reset Code</h2>
                <p>AI Interview Coach</p>
            </div>
            
            <div class="content">
                <p>Hello ${userName},</p>
                
                <p>Your password reset code is:</p>
                
                <div class="code">${otp}</div>
                
                <p>Enter this code on the password reset page to continue.</p>
                
                <div class="note">
                    <p><strong>Note:</strong> This code expires in 10 minutes.</p>
                    <p>If you didn't request this, please ignore this email.</p>
                </div>
                
                <p>For account: ${email}</p>
            </div>
            
            <div class="footer">
                <p>© ${currentYear} AI Interview Coach</p>
                <p>Automated message - do not reply</p>
            </div>
        </div>
    </body>
    </html>
    `;
}
}

module.exports = new EmailService();
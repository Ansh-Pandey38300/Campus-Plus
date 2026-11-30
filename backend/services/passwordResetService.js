const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const AppError = require('../utils/AppError');
const passwordResetModel = require('../models/passwordResetModel');
const sendEmail = require('../utils/sendEmail');

async function forgotPassword(email) {
    if (typeof email !== 'string' || !email.trim()) {
        throw new AppError('Email is required.', 400);
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await passwordResetModel.findUserByEmail(
        normalizedEmail
    );

    if (!user) {
        return {
            message: 'If an account exists, an OTP has been sent.'
        };
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    const otpHash = await bcrypt.hash(otp, 10);

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await passwordResetModel.saveOtp(
        user.id,
        otpHash,
        expiresAt
    );

    try {
        await sendEmail(
            normalizedEmail,
            'Campus Plus Password Reset OTP',
            `Your Campus Plus password reset OTP is ${otp}.

This OTP expires in 10 minutes.

If you did not request this password reset, please ignore this email.`
        );
    } catch (error) {
        await passwordResetModel.deleteReset(user.id);

        console.error('Password reset email failed:', error);

        throw new AppError(
            'Unable to send OTP. Please try again later.',
            503
        );
    }

    return {
        message: 'If an account exists, an OTP has been sent.'
    };
}

async function verifyResetOtp(email, otp) {
    if (
        typeof email !== 'string' ||
        typeof otp !== 'string' ||
        !email.trim() ||
        !/^\d{6}$/.test(otp)
    ) {
        throw new AppError('Valid email and 6-digit OTP are required.', 400);
    }

    const normalizedEmail = email.trim().toLowerCase();

    const reset = await passwordResetModel.findResetByEmail(
        normalizedEmail
    );

    if (!reset) {
        throw new AppError('Invalid or expired OTP.', 400);
    }

    if (new Date(reset.expires_at) <= new Date()) {
        await passwordResetModel.deleteReset(reset.user_id);
        throw new AppError('OTP has expired. Request a new OTP.', 400);
    }

    if (reset.verified_at) {
        throw new AppError('OTP has already been used.', 400);
    }

    if (reset.attempts >= 5) {
        await passwordResetModel.deleteReset(reset.user_id);
        throw new AppError('Too many attempts. Request a new OTP.', 429);
    }

    const matches = await bcrypt.compare(otp, reset.otp_hash);

    if (!matches) {
        await passwordResetModel.incrementAttempts(reset.user_id);
        throw new AppError('Invalid OTP.', 400);
    }

    await passwordResetModel.markVerified(reset.user_id);

    const resetToken = jwt.sign(
        {
            sub: reset.user_id,
            purpose: 'password-reset'
        },
        process.env.JWT_SECRET,
        {
            expiresIn: '10m'
        }
    );

    return {
        message: 'OTP verified successfully.',
        resetToken
    };
}

async function resetPassword(resetToken, newPassword) {
    if (
        typeof resetToken !== 'string' ||
        typeof newPassword !== 'string'
    ) {
        throw new AppError('Reset token and new password are required.', 400);
    }

    if (
        newPassword.length < 8 ||
        Buffer.byteLength(newPassword, 'utf8') > 72
    ) {
        throw new AppError(
            'Password must contain at least 8 characters and no more than 72 UTF-8 bytes.',
            400
        );
    }

    let decoded;

    try {
        decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
    } catch (error) {
        throw new AppError('Invalid or expired reset session.', 401);
    }

    if (
        decoded.purpose !== 'password-reset' ||
        !Number.isSafeInteger(Number(decoded.sub))
    ) {
        throw new AppError('Invalid reset token.', 401);
    }

    const userId = Number(decoded.sub);

    const reset = await passwordResetModel.findVerifiedReset(userId);

    if (!reset) {
        throw new AppError('Reset session expired. Start again.', 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await passwordResetModel.updatePassword(
        userId,
        passwordHash
    );

    return {
        message: 'Password reset successful. Please log in.'
    };
}

module.exports = {
    forgotPassword,
    verifyResetOtp,
    resetPassword
};
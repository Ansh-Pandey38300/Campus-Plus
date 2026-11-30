const asyncHandler = require('../utils/asyncHandler');

const {
    forgotPassword,
    verifyResetOtp,
    resetPassword
} = require('../services/passwordResetService');

const forgotPasswordController = asyncHandler(async (req, res) => {
    const result = await forgotPassword(req.body?.email);

    res.status(200).json(result);
});

const verifyResetOtpController = asyncHandler(async (req, res) => {
    const result = await verifyResetOtp(
        req.body?.email,
        req.body?.otp
    );

    res.status(200).json(result);
});

const resetPasswordController = asyncHandler(async (req, res) => {
    const result = await resetPassword(
        req.body?.resetToken,
        req.body?.newPassword
    );

    res.status(200).json(result);
});

module.exports = {
    forgotPasswordController,
    verifyResetOtpController,
    resetPasswordController
};
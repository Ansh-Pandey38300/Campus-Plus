const express = require('express');
const router = express.Router();

const {
    forgotPasswordController,
    verifyResetOtpController,
    resetPasswordController
} = require('../controllers/passwordResetController');

router.post('/auth/forgot-password', forgotPasswordController);

router.post('/auth/verify-reset-otp', verifyResetOtpController);

router.post('/auth/reset-password', resetPasswordController);

module.exports = router;
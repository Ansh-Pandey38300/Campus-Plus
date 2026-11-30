const asyncHandler = require('../utils/asyncHandler');
const paymentService = require('../services/paymentService');
const razorpayService = require('../services/razorpayService');

const createRazorpayOrder = asyncHandler(async (req, res) => {
  const order = await razorpayService.createOrderForDeal(
    req.params.id,
    req.user.id
  );

  res.status(201).json(order);
});

const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const transaction = await razorpayService.verifyPaymentForDeal(
    req.params.id,
    req.user.id,
    req.body
  );

  res.status(200).json({
    message: 'Razorpay payment verified successfully.',
    transaction
  });
});

const markPaymentCompleted = asyncHandler(async (req, res) => {
  const result = await paymentService.markPaymentCompleted(
    req.params.id,
    req.user.id,
    req.body.payment_method
  );

  res.status(200).json({
    message: 'Payment marked as completed.',
    transaction: result
  });
});

const confirmPaymentReceived = asyncHandler(async (req, res) => {
  const result = await paymentService.confirmPaymentReceived(
    req.params.id,
    req.user.id
  );

  res.status(200).json({
    message: 'Payment received and deal completed.',
    result
  });
});

module.exports = {
  createRazorpayOrder,
  verifyRazorpayPayment,
  markPaymentCompleted,
  confirmPaymentReceived
};

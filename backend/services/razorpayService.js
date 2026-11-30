const crypto = require('crypto');
const db = require('../db');
const AppError = require('../utils/AppError');

function requireRazorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new AppError('Razorpay is not configured on the server.', 500);
  }

  return { keyId, keySecret };
}

async function callRazorpay(path, body) {
  const { keyId, keySecret } = requireRazorpayCredentials();
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data?.error?.description || 'Razorpay order request failed.';
    throw new AppError(message, 500);
  }

  return data;
}

function verifyCheckoutSignature(orderId, paymentId, receivedSignature) {
  const { keySecret } = requireRazorpayCredentials();
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuffer = Buffer.from(expected, 'hex');
  const receivedBuffer = Buffer.from(String(receivedSignature), 'hex');

  return expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

async function createOrderForDeal(dealIdValue, userId) {
  const dealId = Number(dealIdValue);

  if (!Number.isSafeInteger(dealId) || dealId <= 0) {
    throw new AppError('Invalid deal ID.', 400);
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [deals] = await connection.execute(
      `SELECT id, buyer_id, status
       FROM deals
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`,
      [dealId]
    );
    const deal = deals[0];

    if (!deal) throw new AppError('Deal not found.', 404);
    if (Number(deal.buyer_id) !== Number(userId)) {
      throw new AppError('Only the buyer can initiate payment.', 403);
    }
    if (deal.status !== 'confirmed') {
      throw new AppError('Payment is not available for this deal.', 409);
    }

    const [transactions] = await connection.execute(
      `SELECT id, amount, status, razorpay_order_id
       FROM transactions
       WHERE deal_id = ?
       ORDER BY id DESC
       LIMIT 1
       FOR UPDATE`,
      [dealId]
    );
    const transaction = transactions[0];

    if (!transaction) throw new AppError('Transaction not found.', 404);
    if (transaction.status !== 'pending') {
      throw new AppError('This transaction is not pending.', 409);
    }

    if (transaction.razorpay_order_id) {
      await connection.commit();
      return {
        order_id: transaction.razorpay_order_id,
        amount: Math.round(Number(transaction.amount) * 100),
        currency: process.env.RAZORPAY_CURRENCY || 'INR',
        key_id: process.env.RAZORPAY_KEY_ID
      };
    }

    const amount = Math.round(Number(transaction.amount) * 100);
    if (!Number.isSafeInteger(amount) || amount < 100) {
      throw new AppError('Payment amount must be at least ₹1.00.', 400);
    }

    const currency = process.env.RAZORPAY_CURRENCY || 'INR';
    const order = await callRazorpay('/orders', {
      amount,
      currency,
      receipt: `campusplus_deal_${dealId}_${Date.now()}`,
      notes: { deal_id: String(dealId), transaction_id: String(transaction.id) }
    });

    await connection.execute(
      `UPDATE transactions
       SET payment_method = 'razorpay', razorpay_order_id = ?
       WHERE id = ? AND status = 'pending'`,
      [order.id, transaction.id]
    );

    await connection.commit();

    return {
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: process.env.RAZORPAY_KEY_ID
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function verifyPaymentForDeal(dealIdValue, userId, payload) {
  const dealId = Number(dealIdValue);
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId,
    razorpay_signature: signature } = payload || {};

  if (!Number.isSafeInteger(dealId) || dealId <= 0) {
    throw new AppError('Invalid deal ID.', 400);
  }
  if (![orderId, paymentId, signature].every(
    (value) => typeof value === 'string' && value.trim()
  )) {
    throw new AppError('Razorpay payment details are incomplete.', 400);
  }

  if (!verifyCheckoutSignature(orderId, paymentId, signature)) {
    throw new AppError('Payment signature verification failed.', 400);
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [deals] = await connection.execute(
      `SELECT id, buyer_id, status
       FROM deals
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`,
      [dealId]
    );
    const deal = deals[0];

    if (!deal) throw new AppError('Deal not found.', 404);
    if (Number(deal.buyer_id) !== Number(userId)) {
      throw new AppError('Only the buyer can verify this payment.', 403);
    }
    if (deal.status !== 'confirmed') {
      throw new AppError('This deal cannot accept a payment.', 409);
    }

    const [transactions] = await connection.execute(
      `SELECT id, status, razorpay_order_id
       FROM transactions
       WHERE deal_id = ?
       ORDER BY id DESC
       LIMIT 1
       FOR UPDATE`,
      [dealId]
    );
    const transaction = transactions[0];

    if (!transaction) throw new AppError('Transaction not found.', 404);
    if (transaction.razorpay_order_id !== orderId) {
      throw new AppError('Payment order does not match this deal.', 400);
    }
    if (transaction.status === 'paid') {
      throw new AppError('This transaction has already been paid.', 409);
    }
    if (transaction.status !== 'pending') {
      throw new AppError('This transaction is not pending.', 409);
    }

    await connection.execute(
      `UPDATE transactions
       SET payment_method = 'razorpay',
           status = 'paid',
           reference_code = ?,
           razorpay_payment_id = ?,
           razorpay_signature = ?
       WHERE id = ? AND status = 'pending'`,
      [paymentId, paymentId, signature, transaction.id]
    );

    await connection.commit();

    return {
      deal_id: dealId,
      transaction_id: transaction.id,
      payment_method: 'razorpay',
      payment_id: paymentId,
      status: 'paid'
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  createOrderForDeal,
  verifyPaymentForDeal
};

const crypto = require('crypto');
const AppError = require('../utils/AppError');

const {
  runTransaction
} = require('./transactionManager');

function getCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new AppError(
      'Razorpay credentials are missing.',
      500
    );
  }

  return {
    keyId,
    keySecret
  };
}

function getCurrency() {
  return process.env.RAZORPAY_CURRENCY || 'INR';
}

function parseDealId(value) {
  const id = Number(value);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new AppError('Invalid deal ID.', 400);
  }

  return id;
}

function getAmountInPaise(amount) {
  const paise = Math.round(Number(amount) * 100);

  if (!Number.isSafeInteger(paise) || paise < 100) {
    throw new AppError(
      'Payment amount must be at least ₹1.',
      400
    );
  }

  return paise;
}

async function callRazorpay(path, body) {
  const { keyId, keySecret } = getCredentials();

  let response;

  try {
    response = await fetch(
      `https://api.razorpay.com/v1${path}`,
      {
        method: body === undefined ? 'GET' : 'POST',

        headers: {
          Authorization: `Basic ${Buffer.from(
            `${keyId}:${keySecret}`
          ).toString('base64')}`,

          'Content-Type': 'application/json'
        },

        body: body === undefined
          ? undefined
          : JSON.stringify(body),

        signal: AbortSignal.timeout(15000)
      }
    );

  } catch (error) {
    throw new AppError(
      'Unable to contact Razorpay. Check your connection and payment status before retrying.',
      502
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    console.error(
      '[Razorpay]',
      response.status,
      data?.error?.code
    );

    throw new AppError(
      data?.error?.description ||
      'Razorpay request failed.',
      502
    );
  }

  return data;
}

function verifyCheckoutSignature(
  orderId,
  paymentId,
  signature
) {
  if (
    typeof signature !== 'string' ||
    !/^[a-fA-F0-9]{64}$/.test(signature)
  ) {
    return false;
  }

  const { keySecret } = getCredentials();

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();

  const received = Buffer.from(signature, 'hex');

  return (
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
  );
}

async function getLockedPayment(
  connection,
  dealId,
  userId
) {
  const [deals] = await connection.execute(
    `SELECT id, buyer_id, seller_id, status,
            agreed_amount
     FROM deals
     WHERE id = ?
     LIMIT 1
     FOR UPDATE`,
    [dealId]
  );

  const deal = deals[0];

  if (!deal) {
    throw new AppError('Deal not found.', 404);
  }

  if (Number(deal.buyer_id) !== Number(userId)) {
    throw new AppError(
      'Only the buyer can perform online payment.',
      403
    );
  }

  const [transactions] = await connection.execute(
    `SELECT id, deal_id, amount, status,
            payment_method, razorpay_order_id,
            razorpay_payment_id
     FROM transactions
     WHERE deal_id = ?
     ORDER BY id DESC
     LIMIT 1
     FOR UPDATE`,
    [dealId]
  );

  const transaction = transactions[0];

  if (!transaction) {
    throw new AppError(
      'Payment transaction not found.',
      404
    );
  }

  return {
    deal,
    transaction
  };
}

function validateCapturedPayment(
  payment,
  transaction
) {
  return (
    payment &&
    payment.order_id === transaction.razorpay_order_id &&
    payment.status === 'captured' &&
    Number(payment.amount) ===
      getAmountInPaise(transaction.amount) &&
    payment.currency === getCurrency()
  );
}

function getPaymentMethod(payment) {
  switch (payment.method) {
    case 'card':
      return 'razorpay_card';

    case 'upi':
      return 'razorpay_upi';

    case 'netbanking':
      return 'razorpay_netbanking';

    case 'wallet':
      return 'razorpay_wallet';

    default:
      return 'razorpay';
  }
}

async function recordCapturedPayment(
  connection,
  transaction,
  payment,
  signature = null
) {
  if (!validateCapturedPayment(payment, transaction)) {
    throw new AppError(
      'Payment is not captured or does not match the deal.',
      409
    );
  }

  const paymentMethod = getPaymentMethod(payment);

  const [result] = await connection.execute(
    `UPDATE transactions
     SET status = 'paid',
         payment_method = ?,
         reference_code = ?,
         razorpay_payment_id = ?,
         razorpay_signature = ?
     WHERE id = ?
       AND status = 'pending'`,
    [
      paymentMethod,
      payment.id,
      payment.id,
      signature,
      transaction.id
    ]
  );

  if (result.affectedRows !== 1) {
    throw new AppError(
      'Payment status changed. Refresh the deal.',
      409
    );
  }

  return {
    deal_id: transaction.deal_id,
    transaction_id: transaction.id,
    payment_id: payment.id,
    payment_method: paymentMethod,
    status: 'paid'
  };
}

async function findCapturedPayment(transaction) {
  if (!transaction.razorpay_order_id) {
    return null;
  }

  const result = await callRazorpay(
    `/orders/${encodeURIComponent(
      transaction.razorpay_order_id
    )}/payments`
  );

  return (result.items || []).find(
    payment =>
      validateCapturedPayment(payment, transaction)
  ) || null;
}

async function createOrderForDeal(
  dealIdValue,
  userId
) {
  const dealId = parseDealId(dealIdValue);

  return runTransaction(
    async connection => {
      const {
        deal,
        transaction
      } = await getLockedPayment(
        connection,
        dealId,
        userId
      );

      if (transaction.status === 'paid') {
        return {
          already_paid: true,
          status: 'paid'
        };
      }

      if (deal.status !== 'confirmed') {
        throw new AppError(
          'This deal cannot accept payment.',
          409
        );
      }

      if (transaction.status !== 'pending') {
        throw new AppError(
          'Payment is not pending.',
          409
        );
      }

      if (transaction.payment_method === 'cash') {
        throw new AppError(
          'Cash on delivery has already been selected.',
          409
        );
      }

      const amount = getAmountInPaise(
        transaction.amount
      );

      if (
        amount !== getAmountInPaise(deal.agreed_amount)
      ) {
        throw new AppError(
          'Transaction amount does not match the agreed amount.',
          409
        );
      }

      const currency = getCurrency();
      const { keyId } = getCredentials();

      // Reconcile an existing order before allowing retry.

      if (transaction.razorpay_order_id) {
        const capturedPayment =
          await findCapturedPayment(transaction);

        if (capturedPayment) {
          await recordCapturedPayment(
            connection,
            transaction,
            capturedPayment
          );

          return {
            already_paid: true,
            status: 'paid'
          };
        }

        const existingOrder = await callRazorpay(
          `/orders/${encodeURIComponent(
            transaction.razorpay_order_id
          )}`
        );

        if (
          Number(existingOrder.amount) !== amount ||
          existingOrder.currency !== currency
        ) {
          throw new AppError(
            'Existing payment order amount or currency does not match.',
            409
          );
        }

        if (
          existingOrder.status === 'paid' ||
          Number(existingOrder.amount_paid) > 0
        ) {
          throw new AppError(
            'Payment is being reconciled. Do not pay again.',
            409
          );
        }

        return {
          order_id: existingOrder.id,
          amount: existingOrder.amount,
          currency: existingOrder.currency,
          key_id: keyId,
          already_paid: false
        };
      }

      // Create a new Razorpay order.

      const order = await callRazorpay('/orders', {
        amount,
        currency,

        receipt: `cp_deal_${dealId}_txn_${transaction.id}`,

        notes: {
          deal_id: String(dealId),
          transaction_id: String(transaction.id)
        }
      });

      if (
        !order.id ||
        Number(order.amount) !== amount ||
        order.currency !== currency
      ) {
        throw new AppError(
          'Invalid order returned by Razorpay.',
          502
        );
      }

      await connection.execute(
        `UPDATE transactions
         SET payment_method = 'razorpay',
             razorpay_order_id = ?
         WHERE id = ?
           AND status = 'pending'`,
        [
          order.id,
          transaction.id
        ]
      );

      return {
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        key_id: keyId,
        already_paid: false
      };
    },

    {
      name: 'RAZORPAY_CREATE_ORDER',
      userId
    }
  );
}

async function verifyPaymentForDeal(
  dealIdValue,
  userId,
  payload
) {
  const dealId = parseDealId(dealIdValue);

  const {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature
  } = payload || {};

  if (
    typeof orderId !== 'string' ||
    typeof paymentId !== 'string' ||
    typeof signature !== 'string' ||
    !orderId.startsWith('order_') ||
    !paymentId.startsWith('pay_')
  ) {
    throw new AppError(
      'Incomplete or invalid payment details.',
      400
    );
  }

  return runTransaction(
    async connection => {
      const {
        deal,
        transaction
      } = await getLockedPayment(
        connection,
        dealId,
        userId
      );

      // Use the order ID stored in our database.

      if (
        transaction.razorpay_order_id !== orderId
      ) {
        throw new AppError(
          'Payment order does not match this deal.',
          400
        );
      }

      if (
        !verifyCheckoutSignature(
          transaction.razorpay_order_id,
          paymentId,
          signature
        )
      ) {
        throw new AppError(
          'Payment signature verification failed.',
          400
        );
      }

      // Idempotent verification.

      if (transaction.status === 'paid') {
        if (
          transaction.razorpay_payment_id !== paymentId
        ) {
          throw new AppError(
            'This deal has a different recorded payment.',
            409
          );
        }

        return {
          deal_id: dealId,
          payment_id: paymentId,
          status: 'paid'
        };
      }

      if (
        deal.status !== 'confirmed' ||
        transaction.status !== 'pending'
      ) {
        throw new AppError(
          'Payment cannot be verified for this deal.',
          409
        );
      }

      const payment = await callRazorpay(
        `/payments/${encodeURIComponent(paymentId)}`
      );

      return recordCapturedPayment(
        connection,
        transaction,
        payment,
        signature
      );
    },

    {
      name: 'RAZORPAY_VERIFY_PAYMENT',
      userId
    }
  );
}

module.exports = {
  createOrderForDeal,
  verifyPaymentForDeal
};
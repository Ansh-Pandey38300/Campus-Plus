const db = require('../db');
const transactionManager = require('../services/transactionManager');

// Get a request and lock it so concurrent offers for the same
// request are processed one at a time inside a transaction.
async function getRequestForUpdate(connection, requestId) {
  const [rows] = await connection.execute(
    `SELECT
       id,
       buyer_id,
       max_budget,
       status,
       deadline
     FROM requests
     WHERE id = ?
     LIMIT 1
     FOR UPDATE`,
    [requestId]
  );

  return rows[0] || null;
}

// Get the seller's existing offer, if any.
async function getSellerOfferForUpdate(
  connection,
  requestId,
  sellerId
) {
  const [rows] = await connection.execute(
    `SELECT
       id,
       request_id,
       seller_id,
       offered_price,
       offer_note,
       created_at,
       updated_at
     FROM offers
     WHERE request_id = ?
       AND seller_id = ?
     LIMIT 1
     FOR UPDATE`,
    [requestId, sellerId]
  );

  return rows[0] || null;
}

// Find the lowest offer made by a different seller.
async function getLowestCompetingOffer(
  connection,
  requestId,
  sellerId
) {
  const [rows] = await connection.execute(
    `SELECT MIN(offered_price) AS lowest_price
     FROM offers
     WHERE request_id = ?
       AND seller_id <> ?`,
    [requestId, sellerId]
  );

  return rows[0]?.lowest_price ?? null;
}

// Insert a new offer.
async function insertOffer(
  connection,
  {
    requestId,
    sellerId,
    offeredPrice,
    offerNote
  }
) {
  const [result] = await connection.execute(
    `INSERT INTO offers (
       request_id,
       seller_id,
       offered_price,
       offer_note
     )
     VALUES (?, ?, ?, ?)`,
    [
      requestId,
      sellerId,
      offeredPrice,
      offerNote
    ]
  );

  return result.insertId;
}

// Update an existing offer during a valid price revision.
async function updateOffer(
  connection,
  {
    offerId,
    offeredPrice,
    offerNote
  }
) {
  await connection.execute(
    `UPDATE offers
     SET offered_price = ?,
         offer_note = ?
     WHERE id = ?`,
    [
      offeredPrice,
      offerNote,
      offerId
    ]
  );
}

// Append a history row. Never overwrite previous history.
async function insertOfferHistory(
  connection,
  {
    offerId,
    previousPrice,
    newPrice,
    changedByUserId
  }
) {
  await connection.execute(
    `INSERT INTO offer_history (
       offer_id,
       previous_price,
       new_price,
       changed_by_user_id
     )
     VALUES (?, ?, ?, ?)`,
    [
      offerId,
      previousPrice,
      newPrice,
      changedByUserId
    ]
  );
}

// Retrieve one offer by ID.
async function getOfferById(offerId) {
  const [rows] = await db.execute(
    `SELECT
       o.id,
       o.request_id,
       o.seller_id,
       o.offered_price,
       o.offer_note,
       o.created_at,
       o.updated_at,
       u.name AS seller_name
     FROM offers o
     INNER JOIN users u ON u.id = o.seller_id
     WHERE o.id = ?
     LIMIT 1`,
    [offerId]
  );

  return rows[0] || null;
}

// Retrieve all offers for a request, including seller ratings.
async function getOffersForRequest(requestId) {
  const [rows] = await db.execute(
    `SELECT
       o.id,
       o.request_id,
       o.seller_id,
       u.name AS seller_name,
       o.offered_price,
       o.offer_note,
       o.created_at,
       o.updated_at,
       COALESCE(
         seller_ratings.average_rating, 0
       ) AS seller_average_rating,
       COALESCE(
         seller_ratings.total_ratings, 0
       ) AS seller_total_ratings
     FROM offers o
     INNER JOIN users u ON u.id = o.seller_id

     LEFT JOIN (
       SELECT
         seller_id,
         ROUND(AVG(stars), 2) AS average_rating,
         COUNT(*) AS total_ratings
       FROM ratings
       GROUP BY seller_id
     ) seller_ratings
       ON seller_ratings.seller_id = o.seller_id

     WHERE o.request_id = ?

     ORDER BY
       o.offered_price ASC,
       o.created_at ASC,
       o.id ASC`,
    [requestId]
  );

  return rows;
}

// Retrieve the authenticated seller's offer for a request.
async function getSellerOffer(requestId, sellerId) {
  const [rows] = await db.execute(
    `SELECT
       id,
       request_id,
       seller_id,
       offered_price,
       offer_note,
       created_at,
       updated_at
     FROM offers
     WHERE request_id = ?
       AND seller_id = ?
     LIMIT 1`,
    [requestId, sellerId]
  );

  return rows[0] || null;
}

// Retrieve chronological offer price history.
async function getOfferHistory(offerId) {
  const [rows] = await db.execute(
    `SELECT
       id,
       offer_id,
       previous_price,
       new_price,
       changed_by_user_id,
       created_at
     FROM offer_history
     WHERE offer_id = ?
     ORDER BY created_at ASC, id ASC`,
    [offerId]
  );

  return rows;
}

// Get request ownership and offer details for authorization.
async function getOfferAccessDetails(offerId) {
  const [rows] = await db.execute(
    `SELECT
       o.id AS offer_id,
       o.request_id,
       o.seller_id,
       r.buyer_id
     FROM offers o
     INNER JOIN requests r ON r.id = o.request_id
     WHERE o.id = ?
     LIMIT 1`,
    [offerId]
  );

  return rows[0] || null;
}

// =====================================================
// CENTRALIZED TRANSACTION MANAGEMENT
// =====================================================
//
// All transactions executed through this function are
// monitored by the centralized transaction manager.
//
// Supported monitoring:
// 1. BEGIN TRANSACTION
// 2. READ operations
// 3. INSERT operations
// 4. UPDATE operations
// 5. DELETE operations
// 6. Explicit lock requests
// 7. Observed lock acquisitions
// 8. COMMIT
// 9. ROLLBACK
// 10. Transaction execution duration
// 11. Transaction isolation level
// 12. Database connection ID
//
// Transaction traces are stored separately from the
// business transaction so that rollback does not
// remove diagnostic information.
//
// =====================================================

async function withTransaction(work, options = {}) {
  return transactionManager.runTransaction(
    work,
    options
  );
}

// =====================================================
// OFFER SELECTION AND DEAL CONFIRMATION
// =====================================================

// Retrieve the request associated with an offer.
async function getOfferRequestId(connection, offerId) {
  const [rows] = await connection.execute(
    `SELECT request_id
     FROM offers
     WHERE id = ?
     LIMIT 1`,
    [offerId]
  );

  return rows[0] || null;
}

// Lock the request before accepting an offer.
async function getRequestForSelection(
  connection,
  requestId
) {
  const [rows] = await connection.execute(
    `SELECT
       id,
       buyer_id,
       status,
       deadline,
       deadline <= NOW() AS is_expired
     FROM requests
     WHERE id = ?
     LIMIT 1
     FOR UPDATE`,
    [requestId]
  );

  return rows[0] || null;
}

// Lock the selected offer before creating the deal.
async function getOfferForSelection(
  connection,
  offerId
) {
  const [rows] = await connection.execute(
    `SELECT
       id,
       request_id,
       seller_id,
       offered_price
     FROM offers
     WHERE id = ?
     LIMIT 1
     FOR UPDATE`,
    [offerId]
  );

  return rows[0] || null;
}

// Create a confirmed deal.
async function createDeal(
  connection,
  {
    requestId,
    offerId,
    buyerId,
    sellerId,
    agreedAmount
  }
) {
  const [result] = await connection.execute(
    `INSERT INTO deals (
       request_id,
       offer_id,
       buyer_id,
       seller_id,
       agreed_amount,
       status
     )
     VALUES (?, ?, ?, ?, ?, 'confirmed')`,
    [
      requestId,
      offerId,
      buyerId,
      sellerId,
      agreedAmount
    ]
  );

  return result.insertId;
}

// Initialize the pending payment transaction.
async function createPendingTransaction(
  connection,
  {
    dealId,
    amount,
    paymentMethod = 'upi'
  }
) {
  const [result] = await connection.execute(
    `INSERT INTO transactions (
       deal_id,
       amount,
       payment_method,
       status
     )
     VALUES (?, ?, ?, 'pending')`,
    [
      dealId,
      amount,
      paymentMethod
    ]
  );

  return result.insertId;
}

// Initialize the handover process.
async function createHandoverRecord(
  connection,
  dealId
) {
  const [result] = await connection.execute(
    `INSERT INTO handover_records (
       deal_id,
       status
     )
     VALUES (?, 'agreed')`,
    [dealId]
  );

  return result.insertId;
}

// Close the request after successful deal creation.
async function closeRequest(connection, requestId) {
  const [result] = await connection.execute(
    `UPDATE requests
     SET status = 'closed'
     WHERE id = ?
       AND status = 'open'`,
    [requestId]
  );

  if (result.affectedRows !== 1) {
    throw new Error(
      'Request could not be closed.'
    );
  }
}

// =====================================================
// MODULE EXPORTS
// =====================================================

module.exports = {
  getRequestForUpdate,
  getSellerOfferForUpdate,
  getLowestCompetingOffer,
  insertOffer,
  updateOffer,
  insertOfferHistory,
  getOfferById,
  getOffersForRequest,
  getSellerOffer,
  getOfferHistory,
  getOfferAccessDetails,
  withTransaction,

  // Offer selection
  getOfferRequestId,
  getRequestForSelection,
  getOfferForSelection,
  createDeal,
  createPendingTransaction,
  createHandoverRecord,
  closeRequest
};
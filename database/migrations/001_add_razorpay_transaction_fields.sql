-- Run this migration ONCE against an existing Campus Plus database.
-- Fresh installations already receive these columns from schema/05_deals.sql.
ALTER TABLE transactions
  ADD COLUMN razorpay_order_id VARCHAR(100) NULL,
  ADD COLUMN razorpay_payment_id VARCHAR(100) NULL,
  ADD COLUMN razorpay_signature VARCHAR(255) NULL,
  ADD UNIQUE KEY uq_transactions_razorpay_order_id (razorpay_order_id),
  ADD UNIQUE KEY uq_transactions_razorpay_payment_id (razorpay_payment_id);

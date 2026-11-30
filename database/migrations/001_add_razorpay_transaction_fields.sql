
-- Campus Plus: Safe Razorpay database migration
-- Database: campus_plus
-- This migration is safe to run more than once.
-- It preserves all existing users, deals and transactions.

USE campus_plus;

DROP PROCEDURE IF EXISTS migrate_razorpay_transaction_fields;

DELIMITER //

CREATE PROCEDURE migrate_razorpay_transaction_fields()
BEGIN

    -- Add Razorpay order ID if missing.
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'transactions'
          AND COLUMN_NAME = 'razorpay_order_id'
    ) THEN
        ALTER TABLE transactions
        ADD COLUMN razorpay_order_id VARCHAR(100) NULL;
    END IF;

    -- Add Razorpay payment ID if missing.
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'transactions'
          AND COLUMN_NAME = 'razorpay_payment_id'
    ) THEN
        ALTER TABLE transactions
        ADD COLUMN razorpay_payment_id VARCHAR(100) NULL;
    END IF;

    -- Add Razorpay signature if missing.
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'transactions'
          AND COLUMN_NAME = 'razorpay_signature'
    ) THEN
        ALTER TABLE transactions
        ADD COLUMN razorpay_signature VARCHAR(255) NULL;
    END IF;

    -- Add unique index for Razorpay order IDs if missing.
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'transactions'
          AND INDEX_NAME = 'uq_transactions_razorpay_order_id'
    ) THEN
        ALTER TABLE transactions
        ADD UNIQUE KEY uq_transactions_razorpay_order_id
        (razorpay_order_id);
    END IF;

    -- Add unique index for Razorpay payment IDs if missing.
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'transactions'
          AND INDEX_NAME = 'uq_transactions_razorpay_payment_id'
    ) THEN
        ALTER TABLE transactions
        ADD UNIQUE KEY uq_transactions_razorpay_payment_id
        (razorpay_payment_id);
    END IF;

END//

DELIMITER ;

CALL migrate_razorpay_transaction_fields();

DROP PROCEDURE IF EXISTS migrate_razorpay_transaction_fields;

-- Verify the updated transaction table.
SHOW COLUMNS FROM transactions;

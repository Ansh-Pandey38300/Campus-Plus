const db = require('../db');

async function findUserByEmail(email) {
    const [users] = await db.execute(
        'SELECT id, email FROM users WHERE email = ? LIMIT 1',
        [email]
    );

    return users[0] || null;
}

async function saveOtp(userId, otpHash, expiresAt) {
    await db.execute(
        `INSERT INTO password_resets
            (user_id, otp_hash, expires_at, attempts, verified_at)
         VALUES (?, ?, ?, 0, NULL)
         ON DUPLICATE KEY UPDATE
            otp_hash = VALUES(otp_hash),
            expires_at = VALUES(expires_at),
            attempts = 0,
            verified_at = NULL`,
        [userId, otpHash, expiresAt]
    );
}

async function findResetByEmail(email) {
    const [rows] = await db.execute(
        `SELECT pr.*, u.email
         FROM password_resets pr
         JOIN users u ON u.id = pr.user_id
         WHERE u.email = ?
         LIMIT 1`,
        [email]
    );

    return rows[0] || null;
}

async function incrementAttempts(userId) {
    await db.execute(
        `UPDATE password_resets
         SET attempts = attempts + 1
         WHERE user_id = ?`,
        [userId]
    );
}

async function markVerified(userId) {
    await db.execute(
        `UPDATE password_resets
         SET verified_at = NOW()
         WHERE user_id = ?`,
        [userId]
    );
}

async function findVerifiedReset(userId) {
    const [rows] = await db.execute(
        `SELECT user_id
         FROM password_resets
         WHERE user_id = ?
         AND verified_at IS NOT NULL
         AND expires_at > NOW()
         LIMIT 1`,
        [userId]
    );

    return rows[0] || null;
}

async function deleteReset(userId) {
    await db.execute(
        'DELETE FROM password_resets WHERE user_id = ?',
        [userId]
    );
}

async function updatePassword(userId, passwordHash) {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            'UPDATE users SET password_hash = ? WHERE id = ?',
            [passwordHash, userId]
        );

        await connection.execute(
            'DELETE FROM password_resets WHERE user_id = ?',
            [userId]
        );

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = {
    findUserByEmail,
    saveOtp,
    findResetByEmail,
    incrementAttempts,
    markVerified,
    findVerifiedReset,
    deleteReset,
    updatePassword
};
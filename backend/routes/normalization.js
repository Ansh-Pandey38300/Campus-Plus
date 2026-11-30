const express = require('express');

const router = express.Router();

const authenticateToken = require(
    '../middleware/authenticateToken'
);

const authorizeRole = require(
    '../middleware/authorizeRole'
);

const normalizationService = require(
    '../services/normalizationService'
);

router.get(
    '/normalization/schema',
    authenticateToken,
    authorizeRole('admin'),
    async (req, res, next) => {
        try {
            const data =
                await normalizationService.getNormalizationSchema();

            return res.json({
                success: true,
                data
            });

        } catch (error) {
            console.error(
                '[Normalization Error]',
                error
            );

            next(error);
        }
    }
);

module.exports = router;
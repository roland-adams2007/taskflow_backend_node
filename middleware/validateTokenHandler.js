const asyncHandler = require('express-async-handler');
const jwt = require('jsonwebtoken');
const pool = require('../config/dbConnection');

const validateTokenHandler = asyncHandler(async (req, res, next) => {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401);
        throw new Error('Authorization header is missing.');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
        res.status(401);
        throw new Error('Token is missing.');
    }

    try {
        const decoded = jwt.verify(token, process.env.SECURE_LS_SECRET);
        const [tokens] = await pool.query(
            `SELECT id, expires_at, revoked FROM tokens WHERE jti = ? LIMIT 1`,
            [decoded.jti]
        );

        if (tokens.length == 0) {
            res.status(401);
            throw new Error('Token not found or invalid.');
        }

        const tokenRecord = tokens[0];
        const now = new Date();

        if (new Date(tokenRecord.expires_at) <= now) {
            res.status(401);
            throw new Error('Token has expired.');
        }


        if (tokenRecord.revoked == 1) {
            res.status(401);
            throw new Error('Token has been revoked.');
        }

        const [user] = await pool.query(
            `SELECT id, uuid, fname, lname, email FROM users WHERE uuid = ? LIMIT 1`,
            [decoded.user.uuid]
        );

        if (user.length === 0) {
            res.status(404);
            throw new Error('User not found.');
        }
        req.user = {
            uuid: user[0].uuid,
            email: user[0].email,
            fname: user[0].fname,
            lname: user[0].lname,
        };

        req.jti = decoded.jti;
        next();

    } catch (err) {
        console.error('Token validation error:', err.message);
        res.status(401);
        throw new Error('User is not authorized.');
    }
});

module.exports = validateTokenHandler;

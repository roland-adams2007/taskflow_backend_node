const pool = require('../config/dbConnection');

const User = {
    create: async (userData) => {
        const { fname, lname, uuid, email, password, createdAt } = userData;
        try {
            const sql = `INSERT INTO users (fname, lname, uuid, email, password, created_at) VALUES (?,?, ?, ?, ?,?)`;
            const [result] = await pool.execute(sql, [fname, lname, uuid, email, password, createdAt]);
            return result.insertId;
        } catch (error) {
            console.error('Error creating user:', error);
            return null;
        }
    },
    findByEmail: async (email) => {
        try {
            const sql = `SELECT * FROM users WHERE email = ? LIMIT 1`;
            const [rows] = await pool.execute(sql, [email]);
            return rows[0] || null;
        } catch (error) {
            return null;
        }
    },
    insertToken: async (tokenData) => {
        const { jti, uuid, expires_at, created_at } = tokenData;
        try {
            const [user] = await pool.execute(
                `SELECT id FROM users WHERE uuid = ? LIMIT 1`,
                [uuid]
            );

            if (user.length === 0) {
                throw new Error('User not found for token insertion');
            }
            const user_id = user[0].id;
            const sql = `
                INSERT INTO tokens (user_id, jti, expires_at, revoked, created_at)
                VALUES (?, ?, ?, 0, ?)
                ON DUPLICATE KEY UPDATE
                    expires_at = VALUES(expires_at),
                    revoked = 0,
                    created_at = VALUES(created_at)
            `;
            const [result] = await pool.execute(sql, [user_id, jti, expires_at, created_at]);
            return result.insertId;
        } catch (error) {
            console.error('Error inserting token:', error);
            return null;
        }
    },
    logout: async (jti) => {
        try {
            const sql = `UPDATE tokens SET revoked = 1 WHERE jti = ?`
            const [result] = await pool.execute(sql, [jti]);
            return result;
        } catch (error) {
            return null;
        }
    },
    findByUuid: async (uuid) => {
        try {
            const sql = `SELECT * FROM users WHERE uuid = ? LIMIT 1`;
            const [rows] = await pool.execute(sql, [uuid]);
            return rows[0] || null;
        } catch (error) {
            return null;
        }
    },


};

module.exports = User;

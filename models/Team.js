const pool = require('../config/dbConnection');

const Team = {
    sendInvite: async function (inviteData) {
        const { email, inviterUuid, token, expires_at, status, created_at } = inviteData;
        try {
            const inviterSql = `SELECT id, fname, lname, email FROM users WHERE uuid = ? LIMIT 1`;
            const [inviterRows] = await pool.execute(inviterSql, [inviterUuid]);
            const inviter = inviterRows[0];
            if (!inviter) {
                return null;
            }
            const insertSql = `
                INSERT INTO team_invite_tokens (inviter_id, email, token, expires_at, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
            `;
            await pool.execute(insertSql, [
                inviter.id,
                email,
                token,
                expires_at,
                status,
                created_at
            ]);
            return { email, token };

        } catch (error) {
            console.log(error)
            return null;
        }
    },
    checkUserIfInvited: async function (inviterUuid, email) {
        try {
            const inviterSql = `SELECT id, uuid FROM users WHERE uuid = ? LIMIT 1`;
            const [inviterRows] = await pool.execute(inviterSql, [inviterUuid]);
            const inviter = inviterRows[0];

            if (!inviter) {
                return { success: false, message: "Inviter not found." };
            }

            const userSql = `SELECT id, uuid, email, fname, lname FROM users WHERE email = ? LIMIT 1`;
            const [userRows] = await pool.execute(userSql, [email]);
            const user = userRows[0] || null;

            if (user && user.uuid == inviterUuid) {
                return {
                    exists: true,
                    inTeam: false,
                    isSelf: true,
                    user
                };
            }

            let inTeam = false;
            if (user) {
                const teamSql = `
                    SELECT * FROM teams 
                    WHERE (user_id = ? AND member_id = ?)
                    OR (user_id = ? AND member_id = ?)
                    LIMIT 1
                `;
                const [teamRows] = await pool.execute(teamSql, [
                    inviter.id, user.id,
                    user.id, inviter.id
                ]);
                inTeam = teamRows.length > 0;
            }


            return {
                exists: !!user,
                inTeam,
                isSelf: false,
                user
            };

        } catch (error) {
            return { exists: false, inTeam: false, isSelf: false, user: null };
        }
    },
    fetchInviterDetails: async function (token) {
        try {
            const sql = `
            SELECT 
                t.id AS invite_id,
                t.token,
                t.expires_at,
                t.status,
                u.id AS inviter_id,
                u.fname,
                u.lname,
                u.email AS inviter_email
            FROM team_invite_tokens t
            JOIN users u ON t.inviter_id = u.id
            WHERE t.token = ?
            LIMIT 1
        `;
            const [rows] = await pool.execute(sql, [token]);
            const invite = rows[0];

            if (!invite) {
                return { success: false, message: "Invite not found or invalid." };
            }

            // Step 2: Count inviter’s teammates
            const countSql = `
            SELECT COUNT(*) AS teammate_count 
            FROM teams 
            WHERE user_id = ? OR member_id = ?
        `;
            const [countRows] = await pool.execute(countSql, [invite.inviter_id, invite.inviter_id]);
            const teammateCount = countRows[0]?.teammate_count || 0;

            // Step 3: Return structured response
            return {
                success: true,
                data: {
                    inviter: {
                        fname: invite.fname,
                        lname: invite.lname,
                        email: invite.inviter_email,
                    },
                    expires_at: invite.expires_at,
                    teammate_count: teammateCount,
                }
            };

        } catch (error) {
            console.error(error);
            return { success: false, message: "Error fetching inviter details." };
        }
    },
    accept: async function (token, invitedUuid) {
        try {
            // 1️⃣ Find the invite token
            const [inviteRows] = await pool.execute(
                `SELECT * FROM team_invite_tokens WHERE token = ? LIMIT 1`,
                [token]
            );
            const invite = inviteRows[0];

            if (!invite) {
                return { success: false, message: "Invalid or missing invitation token." };
            }

            // 2️⃣ Check expiration
            const now = new Date();
            if (new Date(invite.expires_at) < now) {
                return { success: false, message: "This invitation has expired." };
            }

            // 3️⃣ Check if already accepted or revoked
            if (invite.status === 1) {
                return { success: false, message: "This invitation has already been accepted." };
            }
            if (invite.status === 3) {
                return { success: false, message: "This invitation has been revoked." };
            }

            // 4️⃣ Get inviter details
            const [inviterRows] = await pool.execute(
                `SELECT id, email FROM users WHERE id = ? LIMIT 1`,
                [invite.inviter_id]
            );
            const inviter = inviterRows[0];
            if (!inviter) {
                return { success: false, message: "Inviter not found." };
            }

            // 5️⃣ Get invited user using UUID instead of ID
            const [invitedRows] = await pool.execute(
                `SELECT id, email FROM users WHERE uuid = ? LIMIT 1`,
                [invitedUuid]
            );
            const invited = invitedRows[0];
            if (!invited) {
                return { success: false, message: "Invited user not found." };
            }

            // 6️⃣ Verify that invite email matches invited user's email
            if (invite.email.toLowerCase() !== invited.email.toLowerCase()) {
                return {
                    success: false,
                    message:
                        "You cannot accept this invite. It was sent to a different email address.",
                };
            }

            // 7️⃣ Check if they are already teammates in any direction
            const [existingRows] = await pool.execute(
                `SELECT id FROM teams 
             WHERE (user_id = ? AND member_id = ?) 
                OR (user_id = ? AND member_id = ?) 
             LIMIT 1`,
                [inviter.id, invited.id, invited.id, inviter.id]
            );

            if (existingRows.length > 0) {
                return { success: false, message: "You are already teammates." };
            }

            // 8️⃣ Add mutual teammates
            await pool.execute(
                `INSERT INTO teams (user_id, member_id, created_at) VALUES (?, ?, NOW()), (?, ?, NOW())`,
                [inviter.id, invited.id, invited.id, inviter.id]
            );

            // 9️⃣ Update invite status to accepted
            await pool.execute(
                `UPDATE team_invite_tokens SET status = 1 WHERE token = ?`,
                [token]
            );

            return { success: true, message: "Invitation accepted successfully." };
        } catch (error) {
            console.error(error);
            return { success: false, message: "Error accepting invitation." };
        }
    },

    decline: async function (token, invitedUuid) {
        try {
            const [inviteRows] = await pool.execute(
                `SELECT * FROM team_invite_tokens WHERE token = ? LIMIT 1`,
                [token]
            );
            const invite = inviteRows[0];

            if (!invite) {
                return { success: false, message: "Invalid or missing invitation token." };
            }

            const [invitedRows] = await pool.execute(
                `SELECT id, email FROM users WHERE uuid = ? LIMIT 1`,
                [invitedUuid]
            );
            const invited = invitedRows[0];
            if (!invited) {
                return { success: false, message: "Invited user not found." };
            }

            // 3️⃣ Verify invited email matches token email
            if (invite.email.toLowerCase() !== invited.email.toLowerCase()) {
                return {
                    success: false,
                    message:
                        "You cannot decline this invite. It was sent to a different email address.",
                };
            }

            const now = new Date();
            if (new Date(invite.expires_at) < now) {
                return { success: false, message: "This invitation has expired." };
            }

            if (invite.status === 1) {
                return { success: false, message: "This invitation has already been accepted." };
            }
            if (invite.status === 2) {
                return { success: false, message: "This invitation was already declined." };
            }
            if (invite.status === 3) {
                return { success: false, message: "This invitation has been revoked." };
            }

            await pool.execute(
                `UPDATE team_invite_tokens SET status = 2 WHERE token = ?`,
                [token]
            );

            return { success: true, message: "Invitation declined successfully." };
        } catch (error) {
            console.error(error);
            return { success: false, message: "Error declining invitation." };
        }
    },

    fetchTeams: async function (uuid) {
        try {
            const [userRows] = await pool.execute(
                `SELECT id, fname, lname, email FROM users WHERE uuid = ? LIMIT 1`,
                [uuid]
            );
            const user = userRows[0];
            if (!user) {
                return { success: false, message: "User not found.", team: [] };
            }
            const userId = user.id;

            const sql = `
        SELECT u.id, u.uuid, u.fname, u.lname, u.email,
               t.role, t.alias, t.created_at AS joined_at
        FROM teams t
        JOIN users u ON u.id = CASE 
            WHEN t.user_id = ? THEN t.member_id
            ELSE t.user_id
        END
        WHERE t.user_id = ? OR t.member_id = ?
        ORDER BY t.created_at ASC
        `;
            const [rows] = await pool.execute(sql, [userId, userId, userId]);

            // 3️⃣ Remove duplicates (if any)
            const seen = new Set();
            const teammates = [];
            for (const row of rows) {
                if (!seen.has(row.id)) {
                    seen.add(row.id);
                    teammates.push({
                        uuid: row.uuid,
                        fname: row.fname,
                        lname: row.lname,
                        email: row.email,
                        role: row.role,
                        alias: row.alias,
                        joined_at: row.joined_at,
                    });
                }
            }

            return { success: true, team: teammates };
        } catch (error) {
            console.error(error);
            return { success: false, message: "Error fetching team.", team: [] };
        }
    },

    fetchStats: async function (uuid) {

    },
    update: async function (userUuid, teammateUuid, updates) {
        try {
            const [userRows] = await pool.execute(
                `SELECT id FROM users WHERE uuid = ? LIMIT 1`,
                [userUuid]
            );
            const user = userRows[0];
            if (!user) return { success: false, message: "User not found." };

            const [teammateRows] = await pool.execute(
                `SELECT id FROM users WHERE uuid = ? LIMIT 1`,
                [teammateUuid]
            );
            const teammate = teammateRows[0];
            if (!teammate) return { success: false, message: "Teammate not found." };

            const fields = [];
            const values = [];

            if (updates.role !== undefined) {
                fields.push("role = ?");
                values.push(updates.role);
            }

            if ("alias" in updates) {
                fields.push("alias = ?");
                values.push(updates.alias);
            }

            if (fields.length === 0) {
                return { success: false, message: "No fields to update." };
            }

            const sql = `
        UPDATE teams SET ${fields.join(", ")}
        WHERE (user_id = ? AND member_id = ?) OR (user_id = ? AND member_id = ?)
        `;
            values.push(user.id, teammate.id, teammate.id, user.id);

            const [result] = await pool.execute(sql, values);

            if (result.affectedRows === 0) {
                return { success: false, message: "Teammate relationship not found." };
            }

            return { success: true, message: "Teammate updated successfully." };
        } catch (error) {
            console.error(error);
            return { success: false, message: "Error updating teammate." };
        }
    },

    delete: async function (userUuid, teammateUuid) {
        try {
            const [userRows] = await pool.execute(
                `SELECT id FROM users WHERE uuid = ? LIMIT 1`,
                [userUuid]
            );
            const user = userRows[0];
            if (!user) return { success: false, message: "User not found." };

            const [teammateRows] = await pool.execute(
                `SELECT id FROM users WHERE uuid = ? LIMIT 1`,
                [teammateUuid]
            );
            const teammate = teammateRows[0];
            if (!teammate) return { success: false, message: "Teammate not found." };

            const sql = `
            DELETE FROM teams 
            WHERE (user_id = ? AND member_id = ?) OR (user_id = ? AND member_id = ?)
            `;
            const [result] = await pool.execute(sql, [user.id, teammate.id, teammate.id, user.id]);

            if (result.affectedRows === 0) {
                return { success: false, message: "Teammate relationship not found." };
            }

            return { success: true, message: "Teammate removed successfully." };
        } catch (error) {
            console.error(error);
            return { success: false, message: "Error deleting teammate." };
        }
    },




}

module.exports = Team;
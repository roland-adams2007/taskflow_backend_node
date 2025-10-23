const pool = require('../config/dbConnection');

const Project = {
    create: async function (projectData) {
        const { name, color, desc, uuid, priority, status, start_date, end_date, created_at, creatorUUid, members } = projectData;

        const [userRows] = await pool.execute(
            `SELECT id, fname, lname, email FROM users WHERE uuid = ? LIMIT 1`,
            [creatorUUid]
        );
        const user = userRows[0];
        if (!user) return { success: false, message: "User not found." };
        const creatorId = user.id;
        const creatorName = `${user.fname} ${user.lname}`;

        // 2. Insert project
        const sql = `INSERT INTO projects
      (uuid, name, description, color, priority, status, start_date, end_date, created_at, creator_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        const [result] = await pool.execute(sql, [
            uuid,
            name,
            desc,
            color,
            priority,
            status,
            start_date,
            end_date,
            created_at || new Date(),
            creatorId
        ]);

        const projectId = result.insertId;

        await pool.execute(
            `INSERT INTO project_team (project_id, user_id, role) VALUES (?, ?, ?)`,
            [projectId, creatorId, "Creator"]
        );

        if (Array.isArray(members) && members.length > 0) {
            for (const memberUuid of members) {
                const [memberRows] = await pool.execute(
                    `SELECT id, fname, lname, email FROM users WHERE uuid = ? LIMIT 1`,
                    [memberUuid]
                );
                const member = memberRows[0];
                if (member) {
                    await pool.execute(
                        `INSERT INTO project_team (project_id, user_id, role) VALUES (?, ?, ?)`,
                        [projectId, member.id, "Member"]
                    );
                }
            }
        }

        const [memberList] = await pool.execute(
            `SELECT u.uuid, u.fname, u.lname, u.email,
                CASE 
                    WHEN pt.user_id = ? THEN ? 
                    ELSE ? 
                END AS addedByName,
                pt.role
         FROM project_team pt
         JOIN users u ON pt.user_id = u.id
         LEFT JOIN projects p ON p.id = pt.project_id
         WHERE pt.project_id = ?`,
            [creatorId, creatorName, creatorName, projectId]
        );

        return { success: true, message: "Project created successfully.", projectId: uuid, members: memberList };
    },


    update: async function (projectData) {
        const { projectUuid, name, color, desc, priority, status, start_date, end_date, addMembers = [], removeMembers = [] } = projectData;
        const [projectRows] = await pool.execute(
            `SELECT id, creator_id FROM projects WHERE uuid = ? LIMIT 1`,
            [projectUuid]
        );
        const project = projectRows[0];
        if (!project) return { success: false, message: "Project not found." };

        const projectId = project.id;
        const creatorId = project.creator_id;
        const sql = `UPDATE projects SET 
      name = ?, description = ?, color = ?, priority = ?, status = ?, start_date = ?, end_date = ? 
      WHERE id = ?`;
        await pool.execute(sql, [name, desc, color, priority, status, start_date, end_date, projectId]);
        if (Array.isArray(removeMembers) && removeMembers.length > 0) {
            for (const memberUuid of removeMembers) {
                const [memberRows] = await pool.execute(
                    `SELECT id FROM users WHERE uuid = ? LIMIT 1`,
                    [memberUuid]
                );
                const member = memberRows[0];
                if (member && member.id !== creatorId) {
                    await pool.execute(
                        `DELETE FROM project_team WHERE project_id = ? AND user_id = ?`,
                        [projectId, member.id]
                    );
                }
            }
        }

        if (Array.isArray(addMembers) && addMembers.length > 0) {
            for (const memberUuid of addMembers) {
                const [memberRows] = await pool.execute(
                    `SELECT id FROM users WHERE uuid = ? LIMIT 1`,
                    [memberUuid]
                );
                const member = memberRows[0];
                if (member) {
                    await pool.execute(
                        `INSERT IGNORE INTO project_team (project_id, user_id) VALUES (?, ?)`,
                        [projectId, member.id]
                    );
                }
            }
        }

        return { success: true, message: "Project updated successfully." };
    },

    getAllProjects: async function (userUuid) {
        const [userRows] = await pool.execute(
            `SELECT id FROM users WHERE uuid = ? LIMIT 1`,
            [userUuid]
        );
        const user = userRows[0];
        if (!user) return { success: false, message: "User not found.", projects: [] };

        const userId = user.id;
        const [projects] = await pool.execute(
            `SELECT DISTINCT 
        p.uuid,
        p.name,
        p.description,
        p.color,
        p.priority,
        p.status,
        p.start_date,
        p.end_date,
        p.created_at
        FROM projects p
        LEFT JOIN project_team pt ON p.id = pt.project_id
        WHERE p.creator_id = ? OR pt.user_id = ?
        ORDER BY p.created_at DESC`,
            [userId, userId]
        );

        return { success: true, projects };

    },

    getProjectDetails: async function (userUuid, projectUuid) {
        const [userRows] = await pool.execute(
            `SELECT id, fname, lname, email FROM users WHERE uuid = ? LIMIT 1`,
            [userUuid]
        );
        const user = userRows[0];
        if (!user) return { success: false, message: "User not found.", project: null };

        const [projectRows] = await pool.execute(
            `SELECT * FROM projects WHERE uuid = ? LIMIT 1`,
            [projectUuid]
        );
        const project = projectRows[0];
        if (!project) return { success: false, message: "Project not found.", project: null };

        // ✅ Fetch only creator uuid
        const [creatorRows] = await pool.execute(
            `SELECT uuid FROM users WHERE id = ? LIMIT 1`,
            [project.creator_id]
        );
        const created_by = creatorRows[0]?.uuid || null;

        let tasks;
        if (project.creator_id === user.id) {
            const [taskRows] = await pool.execute(
                `SELECT t.*, u.uuid AS assignee_uuid, u.fname AS assignee_fname, u.lname AS assignee_lname 
             FROM tasks t
             LEFT JOIN users u ON t.assignee_id = u.id
             WHERE t.project_id = ?`,
                [project.id]
            );
            tasks = taskRows;
        } else {
            const [taskRows] = await pool.execute(
                `SELECT t.*, u.uuid AS assignee_uuid, u.fname AS assignee_fname, u.lname AS assignee_lname 
             FROM tasks t
             LEFT JOIN users u ON t.assignee_id = u.id
             WHERE t.project_id = ? AND t.assignee_id = ?`,
                [project.id, user.id]
            );
            tasks = taskRows;
        }

        const [teammates] = await pool.execute(
            `SELECT u.uuid, u.fname, u.lname, u.email, pt.role
         FROM project_team pt
         JOIN users u ON pt.user_id = u.id
         WHERE pt.project_id = ?`,
            [project.id]
        );

        return {
            success: true,
            project: {
                ...project,
                tasks,
                teammates,
                created_by
            }
        };
    },


    addCommentForProject: async function (userUuid, projectUuid, comment) {
        const [userRows] = await pool.execute(
            `SELECT id, fname, lname, email FROM users WHERE uuid = ? LIMIT 1`,
            [userUuid]
        );
        const user = userRows[0];
        if (!user) return { success: false, message: "User not found." };

        const [projectRows] = await pool.execute(
            `SELECT * FROM projects WHERE uuid = ? LIMIT 1`,
            [projectUuid]
        );
        const project = projectRows[0];
        if (!project) return { success: false, message: "Project not found." };

        const [teamRows] = await pool.execute(
            `SELECT 1 FROM project_team WHERE project_id = ? AND user_id = ?`,
            [project.id, user.id]
        );

        const isCreator = project.creator_id === user.id;
        if (!isCreator && teamRows.length === 0) {
            return { success: false, message: "You are not part of this project and cannot comment." };
        }

        // Insert comment
        await pool.execute(
            `INSERT INTO project_comments (project_id, user_id, comment) VALUES (?, ?, ?)`,
            [project.id, user.id, comment]
        );

        return { success: true, message: "Comment added successfully." };
    },
    getAllCommentsForProject: async function (userUuid, projectUuid) {

        const [userRows] = await pool.execute(
            `SELECT id FROM users WHERE uuid = ? LIMIT 1`,
            [userUuid]
        );
        const user = userRows[0];
        if (!user) return { success: false, message: "User not found." };


        const [projectRows] = await pool.execute(
            `SELECT * FROM projects WHERE uuid = ? LIMIT 1`,
            [projectUuid]
        );
        const project = projectRows[0];
        if (!project) return { success: false, message: "Project not found." };
        const [teamRows] = await pool.execute(
            `SELECT 1 FROM project_team WHERE project_id = ? AND user_id = ?`,
            [project.id, user.id]
        );

        const isCreator = project.creator_id === user.id;
        if (!isCreator && teamRows.length === 0) {
            return { success: false, message: "You are not part of this project." };
        }


        const [comments] = await pool.execute(
            `SELECT pc.id, pc.comment, pc.created_at, u.uuid AS user_uuid, u.fname, u.lname
         FROM project_comments pc
         JOIN users u ON pc.user_id = u.id
         WHERE pc.project_id = ?
         ORDER BY pc.created_at ASC`,
            [project.id]
        );

        return { success: true, comments };
    },
    getTeamForProject: async function (productId) {
        const [projectRows] = await pool.execute(
            `SELECT id FROM projects WHERE uuid = ? LIMIT 1`,
            [productId]
        );
        const project = projectRows[0];
        if (!project) return { success: false, message: "Projects not found." };

        const [teams] = await pool.execute(
            `SELECT 
            u.uuid,
            u.fname,
            u.lname,
            pt.role AS project_role,
            t.role AS team_role,
            t.alias AS team_alias
            FROM project_team pt
            JOIN users u ON pt.user_id = u.id
            LEFT JOIN teams t ON t.member_id = u.id
            WHERE pt.project_id = ?`,
            [project.id]
        );

        return { success: true, teams };
    },
    findProjectByUuid: async function (productId) {
        try {
            const sql = `SELECT * FROM projects WHERE uuid = ? LIMIT 1`;
            const [rows] = await pool.execute(sql, [productId]);
            return rows[0] || null;
        } catch (error) {
            return null;
        }
    },
    addTeamIntoProject: async function (teamId, projectId, createdAT) {

        const [checkProjectTeamRows] = await pool.execute('SELECT id from project_team WHERE user_id =? AND project_id = ?', [teamId, projectId]);
        if (checkProjectTeamRows.length > 0) {
            return { success: false, message: 'Teammate already added to project' }
        }

        const [projectTeamRows] = await pool.execute('INSERT INTO project_team(project_id,user_id,created_at) VALUES(?,?,?)', [projectId, teamId, createdAT]);
        const projectTeam = projectTeamRows[0];
        if (!projectTeam) return { success: false, message: "Unable to add teammate to project" };

        return { success: true, message: 'Teammate added succesfully' }
    }


};

module.exports = Project;
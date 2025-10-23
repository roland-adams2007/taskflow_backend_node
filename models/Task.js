const pool = require('../config/dbConnection');

const Task = {
    create: async function (taskData) {
        try {
            const { title, description, projectId, priority, dueDate, status, assignee, tags, createdAt } = taskData;

            const sql = `INSERT INTO tasks
            (title, description, project_id, priority, status, assignee_id, tags, created_at, due_date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
            const [result] = await pool.execute(sql, [
                title,
                description,
                projectId,
                priority,
                status,
                assignee,
                tags,
                createdAt,
                dueDate
            ]);
            return result.insertId;
        } catch (error) {
            return null;
        }
    },
    checkIfUserIsAssigned: async function (projectId, assignee) {
        try {
            const sql = `SELECT * FROM tasks WHERE project_id = ? AND assignee_id =?  LIMIT 1`;
            const [rows] = await pool.execute(sql, [projectId, assignee]);
            return rows[0] || null;
        } catch (error) {
            return null;
        }
    },
    getAllTask: async function (uuid) {
        try {
            const [taskRows] = await pool.execute(`SELECT  p.name AS project_name,t.id ,t.title, t.status, t.priority, t.tags, t.due_date FROM tasks t INNER JOIN users u ON t.assignee_id = u.id INNER JOIN projects p ON t.project_id = p.id   WHERE u.uuid = ? `, [uuid]);
            return taskRows;
        } catch (error) {
            return null;
        }
    },
    getTaskDetails: async function (uuid, taskId) {
        try {
            const [taskRows] = await pool.execute(
                `SELECT 
                t.*, 
                p.uuid AS project_uuid, 
                p.name AS project_name, 
                p.description AS project_description, 
                p.priority AS project_priority, 
                p.status AS project_status, 
                p.start_date AS project_start_date, 
                p.end_date AS project_end_date
             FROM tasks t
             INNER JOIN projects p ON t.project_id = p.id
             INNER JOIN users u ON u.uuid = ?
             WHERE t.id = ? 
             AND (t.assignee_id = u.id OR p.creator_id = u.id)
             LIMIT 1`,
                [uuid, taskId]
            );

            const task = taskRows[0] || {};
            task.tags = task.tags ? JSON.parse(task.tags) : [];

            return {
                success: true,
                data: task,
                message: Object.keys(task).length
                    ? 'Task retrieved successfully'
                    : 'No task found',
            };
        } catch (err) {
            console.error('Error fetching task details:', err);
            return {
                success: false,
                data: {},
                message: 'Error fetching task details',
            };
        }
    },

    getTaskCount: async function (uuid) {
        try {
            const [rows] = await pool.execute(
                `SELECT COUNT(*) AS count
             FROM tasks t
             INNER JOIN users u ON t.assignee_id = u.id
             WHERE u.uuid = ? AND t.status != 'completed'`,
                [uuid]
            );
            return rows[0]?.count || 0;
        } catch (err) {
            return 0;
        }
    },
    getCalander: async function (uuid, month = null, year = null) {
        try {
            let dateFilter = '';
            const params = [uuid];

            if (month !== null && year !== null) {
                dateFilter = ' AND MONTH(t.due_date) = ? AND YEAR(t.due_date) = ?';
                params.push(month, year);
            }

            const sql = `
            SELECT DISTINCT
                t.id,
                t.title,
                t.description,
                t.due_date,
                t.priority,
                t.status,
                t.tags,
                t.project_id,
                p.uuid as project_uuid,
                p.name AS project_name,
                p.color AS project_color,
                assignee.fname AS assignee_fname,
                assignee.lname AS assignee_lname,
                CASE 
                    WHEN t.assignee_id = u.id THEN 'assigned_task'
                    WHEN p.creator_id = u.id THEN 'created_project_task'
                    WHEN pt.user_id IS NOT NULL THEN 'team_project_task'
                    WHEN tm.member_id IS NOT NULL THEN 'team_member_task'
                END AS task_type
            FROM users u
            LEFT JOIN tasks t ON (
                t.assignee_id = u.id OR
                t.project_id IN (SELECT id FROM projects WHERE creator_id = u.id) OR
                t.project_id IN (SELECT project_id FROM project_team WHERE user_id = u.id) OR
                t.project_id IN (SELECT id FROM projects WHERE creator_id IN 
                    (SELECT user_id FROM teams WHERE member_id = u.id))
            )
            INNER JOIN projects p ON t.project_id = p.id
            LEFT JOIN users assignee ON t.assignee_id = assignee.id
            LEFT JOIN project_team pt ON (p.id = pt.project_id AND pt.user_id = u.id)
            LEFT JOIN teams tm ON (p.creator_id = tm.user_id AND tm.member_id = u.id)
            WHERE u.uuid = ? AND t.due_date IS NOT NULL ${dateFilter}
            ORDER BY t.due_date ASC
        `;

            const [calendarRows] = await pool.execute(sql, params);

            const tasksByDate = {};
            const formattedTasks = calendarRows.map(task => {
                const formattedTask = {
                    id: task.id,
                    title: task.title,
                    description: task.description,
                    due_date: task.due_date,
                    priority: task.priority,
                    status: task.status,
                    project_id: task.project_id,
                    project_uuid: task.project_uuid,
                    project_name: task.project_name,
                    project_color: task.project_color,
                    assignee_name: `${task.assignee_fname} ${task.assignee_lname}`,
                    task_type: task.task_type,
                    tags: task.tags ? JSON.parse(task.tags) : []
                };

                const dateKey = task.due_date.toISOString().split('T')[0];
                if (!tasksByDate[dateKey]) {
                    tasksByDate[dateKey] = [];
                }
                tasksByDate[dateKey].push(formattedTask);

                return formattedTask;
            });

            return {
                data: formattedTasks,
                grouped_by_date: tasksByDate,
                message: 'Calendar tasks retrieved successfully',
                count: formattedTasks.length

            };
        } catch (err) {
            return {
                data: [],
                grouped_by_date: {},
                message: 'Error fetching calendar tasks'

            };
        }
    }

}

module.exports = Task;
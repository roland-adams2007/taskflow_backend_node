const asyncHandler = require('express-async-handler');
const { responseHandler } = require('../middleware/responseHandler');
const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const { sendTaskAssignedMail } = require('../services/taskService');

const createTask = asyncHandler(async function (req, res) {

    const { title, description, projectId, priority, dueDate, status, assignee, tags } = req.body;
    const nowUtc = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const insertData = { createdAt: nowUtc, status: status };
    if (!title) {
        res.status(400);
        throw new Error('TItle is required');
    }
    insertData.title = title;

    if (!description) {
        res.status(400);
        throw new Error('Description is required');
    }
    insertData.description = description;

    if (!projectId) {
        res.status(400);
        throw new Error('Project is required');
    }

    const finndProject = await Project.findProjectByUuid(projectId);
    if (!finndProject) {
        res.status(400);
        throw new Error('Project not found');
    }
    insertData.projectId = finndProject.id;

    const validPriorities = ['low', 'medium', 'high'];
    if (priority && !validPriorities.includes(priority.toLowerCase())) {
        res.status(400);
        throw new Error(`Priority must be one of: ${validPriorities.join(', ')}`);
    }
    insertData.priority = priority;

    if (!dueDate) {
        res.status(400);
        throw new Error('Due date is required');
    }

    const dueDateTime = new Date(dueDate);

    if (dueDateTime < new Date()) {
        res.status(400);
        throw new Error('Due date cannot be in the past');
    }


    insertData.dueDate = dueDate;

    if (!assignee) {
        res.status(400);
        throw new Error('Assignee is required');
    }

    const findAssignee = await User.findByUuid(assignee);
    if (!findAssignee) {
        res.status(400);
        throw new Error('Assignee not found as a user');
    }

    insertData.assignee = findAssignee.id;
    insertData.tags = Array.isArray(tags) ? JSON.stringify(tags) : JSON.stringify([]);

    // const ifExsit = await Task.checkIfUserIsAssigned(finndProject.id, findAssignee.id);

    // if (ifExsit) {
    //     res.status(400);
    //     throw new Error('User is already assigned');
    // }

    const result = await Task.create(insertData);

    if (!result) {
        res.status(400);
        throw new Error('Failed to create task');
    }

    if (assignee != req.user.uuid) {
        await sendTaskAssignedMail(findAssignee.email, { id: result, title, description, priority, status, dueDate });
    }
    res.status(200);
    responseHandler(res, null, 'Task created successfully');

})

const getTasks = asyncHandler(async function (req, res) {
    const uuid = req.user.uuid;
    const data = await Task.getAllTask(uuid);

    if (!data) {
        res.status(500);
        throw new Error('Something went wrong');
    }
    const parsedData = data.map(task => {
        return {
            ...task,
            tags: task.tags ? JSON.parse(task.tags) : []
        };
    });

    res.status(200);
    responseHandler(res, parsedData, 'Retrieved');
});


const getTaskDetails = asyncHandler(async function (req, res) {
    const uuid = req.user.uuid;
    const { taskId } = req.params;
    const data = await Task.getTaskDetails(uuid, taskId);

    if (!data.success) {
        res.status(500);
        throw new Error(data.message || 'Something went wrong');
    }
    res.status(200);
    responseHandler(res, data.data, 'Retrieved');
})

const getTaskCounts = asyncHandler(async function (req, res) {
    const uuid = req.user.uuid;
    const data = await Task.getTaskCount(uuid);
    res.status(200);
    responseHandler(res, data, 'Retrieved');
})

const getCalander = asyncHandler(async function (req, res) {
    const uuid = req.user.uuid;
    const { month, year } = req.query;
    const data = await Task.getCalander(uuid, month, year);
    res.status(200);
    responseHandler(res, data, 'Retrieved');
})

module.exports = { createTask, getTasks, getTaskDetails, getTaskCounts, getCalander }


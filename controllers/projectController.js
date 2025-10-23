const asyncHandler = require('express-async-handler');
const { responseHandler } = require('../middleware/responseHandler');
const generateUUID = require('../utils/generateUUID');
const { sendAddedProjectMail } = require('../services/projectService');
const Project = require('../models/Project');
const User = require('../models/User');


const createProject = asyncHandler(async function (req, res) {
    const { name, color, desc, priority, start, end, members } = req.body;
    const creatorUUid = req.user.uuid;

    // ===== Validation =====
    if (!name || typeof name !== 'string' || name.trim().length < 3) {
        res.status(400);
        throw new Error('Project name is required and should be at least 3 characters');
    }

    if (desc && typeof desc !== 'string') {
        res.status(400);
        throw new Error('Description must be a string');
    }

    if (color && typeof colors !== 'string') {
        res.status(400);
        throw new Error('Color must be a string');
    }

    const validPriorities = ['low', 'medium', 'high'];
    if (!priority || !validPriorities.includes(priority)) {
        res.status(400);
        throw new Error("Priority is required and must be 'low', 'medium', or 'high'");
    }

    if (start && isNaN(new Date(start).getTime())) {
        res.status(400);
        throw new Error('start_date must be a valid date');
    }

    if (end && isNaN(new Date(end).getTime())) {
        res.status(400);
        throw new Error('end_date must be a valid date');
    }

    if (members && !Array.isArray(members)) {
        res.status(400);
        throw new Error('Members must be an array of user UUIDs');
    }

    const uuid = generateUUID();
    const status = 0;
    const nowUtc = new Date().toISOString().slice(0, 19).replace('T', ' ');

    // ===== Create project =====
    const result = await Project.create({
        name,
        color,
        desc,
        uuid,
        priority,
        status,
        start_date: start,
        end_date: end,
        created_at: nowUtc,
        creatorUUid,
        members
    });

    if (!result.success) {
        res.status(400);
        throw new Error(result.message);
    }

    // ===== Send email to members =====

    for (const member of result.members) {
        if (member.uuid !== creatorUUid) {
            await sendAddedProjectMail(member.email, { id: uuid, name });
        }
    }


    res.status(200);
    responseHandler(res, null, 'Project created successfully');
});

const getAllProjects = asyncHandler(async function (req, res) {
    const creatorUUid = req.user.uuid;
    const data = await Project.getAllProjects(creatorUUid);

    if (!data.success) {
        res.status(400);
        throw new Error(data.message || 'Something went wrong');
    }

    res.status(200);
    responseHandler(res, data.projects, 'Retrived');
})

const getProjectTeam = asyncHandler(async function (req, res) {
    const { uuid } = req.params;
    const data = await Project.getTeamForProject(uuid);

    if (!data.success) {
        res.status(400);
        throw new Error(data.message || 'Something went wrong');
    }

    res.status(200);
    responseHandler(res, data.teams, 'Retrived');
})


const getProjectDetails = asyncHandler(async function (req, res) {
    const { uuid } = req.user;
    const { projectId } = req.params;
    const data = await Project.getProjectDetails(uuid, projectId);

    if (!data.success) {
        res.status(400);
        throw new Error(data.message || 'Something went wrong');
    }

    res.status(200);
    responseHandler(res, data.project, 'Retrived');

})

const addComment = asyncHandler(async function (req, res) {
    const { uuid } = req.user;
    const { comment, projectId } = req.body;
    if (!comment) {
        res.status(400);
        throw new Error('Comment is required')
    }
    const data = await Project.addCommentForProject(uuid, projectId, comment);

    if (!data.success) {
        res.status(400);
        throw new Error(data.message || 'Something went wrong');
    }

    res.status(200);
    responseHandler(res, null, data.message || 'Added');
})

const getComment = asyncHandler(async function (req, res) {
    const { uuid } = req.user;
    const { qid } = req.query;
    const data = await Project.getAllCommentsForProject(uuid, qid);

    if (!data.success) {
        res.status(400);
        throw new Error(data.message || 'Something went wrong');
    }

    res.status(200);
    responseHandler(res, data.comments, 'Retrived');
})

const addTeam = asyncHandler(async function (req, res) {
    const { teamId, projectId } = req.body;
    if (!teamId) {
        res.status(400);
        throw new Error('Teammate is required');
    }

    if (!projectId) {
        res.status(400);
        throw new Error('Select a project');
    }


    const finndProject = await Project.findProjectByUuid(projectId);
    if (!finndProject) {
        res.status(400);
        throw new Error('Project not found');
    }


    const findTeam = await User.findByUuid(teamId);
    if (!findTeam) {
        res.status(400);
        throw new Error('Teammate not found as a user');
    }

    const nowUtc = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const data = await Project.addTeamIntoProject(findTeam.id, finndProject.id, nowUtc)

    if (!data.success) {
        res.status(400);
        throw new Error(data.message || 'Something went wrong');
    }

    res.status(200);
    responseHandler(res, null, data.message || 'Added');

})



module.exports = { createProject, getAllProjects, getProjectTeam, getProjectDetails, addComment, getComment, addTeam };

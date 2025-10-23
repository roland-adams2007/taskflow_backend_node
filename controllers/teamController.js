const asyncHandler = require('express-async-handler');
const { responseHandler } = require('../middleware/responseHandler');
const Team = require('../models/Team');
const generateToken = require('../utils/generateToken');
const { sendTeamInviteMail } = require('../services/teamService');


const sendTeamInvite = asyncHandler(async function (req, res) {
    const { email } = req.body;
    const uuid = req.user.uuid;

    if (!email) {
        res.status(400);
        throw new Error('Email is required');
    }

    const check = await Team.checkUserIfInvited(uuid, email);

    if (check.isSelf) {
        res.status(400)
        throw new Error("You can’t invite yourself.");
    }

    if (check.exists && check.inTeam) {
        res.status(400)
        throw new Error("This user is already in your team.");
    }

    if (typeof check.success !== "undefined" && !check.success) {
        res.status(400);
        throw new Error(check.message || "Cannot self invite");
    }

    const token = generateToken();
    const expiresAt = new Date(Date.now() + 1 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 19)
        .replace('T', ' ');

    const nowUtc = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const insertedInvited = await Team.sendInvite({ email: email, inviterUuid: uuid, token: token, expires_at: expiresAt, status: 0, created_at: nowUtc });

    if (!insertedInvited) {
        res.status(400);
        throw new Error('Failed to send invite');
    }

    await sendTeamInviteMail(email, token);

    res.status(200);
    responseHandler(res, null, 'Invite sent successfully');

})


const fetchInviteDetails = asyncHandler(async function (req, res) {
    const { token } = req.query;

    if (!token) {
        res.status(400);
        throw new Error('Token is required');
    }

    const data = await Team.fetchInviterDetails(token);

    if (!data.success) {
        res.status(400);
        throw new Error(data.message || 'Something went wrong');
    }

    res.status(200);
    responseHandler(res, data.data, 'Invite data retrived');
})

const acceptInvite = asyncHandler(async function (req, res) {
    const { token } = req.body;
    if (!token) {
        res.status(400);
        throw new Error('Token is required');
    }
    const uuid = req.user.uuid;

    const accepted = await Team.accept(token, uuid);

    if (!accepted.success) {
        res.status(400);
        throw new Error(accepted.message || 'Something went wrong.')
    }

    res.status(200);
    responseHandler(res, null, accepted.message || 'Accepted')
})

const declineInvite = asyncHandler(async function (req, res) {
    const { token } = req.body;
    if (!token) {
        res.status(400);
        throw new Error('Token is required');
    }
    const uuid = req.user.uuid;

    const declined = await Team.decline(token, uuid);

    if (!declined.success) {
        res.status(400);
        throw new Error(declined.message || 'Something went wrong.');
    }

    res.status(200);
    responseHandler(res, null, declined.message || 'Invitation declined successfully.');
});

const fetchTeams = asyncHandler(async function (req, res) {
    const uuid = req.user.uuid;

    const data = await Team.fetchTeams(uuid);

    if (!data.success) {
        res.status(400);
        throw new Error(declined.message || 'Something went wrong.');
    }

    res.status(200);
    responseHandler(res, data.team, 'Teams Retrived');
})

const updateTeam = asyncHandler(async function (req, res) {
    const { role, alias } = req.body;
    const InviterUuid = req.user.uuid;
    const { uuid } = req.params;

    if (!uuid) {
        res.status(400);
        throw new Error('Select a teammate to update.')
    }
    const data = Team.update(InviterUuid, uuid, { role: role, alias: alias });

    if (!data) {
        res.status(400);
        throw new Error(data.message || 'Something went wrong.')
    }

    res.status(200);
    responseHandler(res, null, data.message || 'Updated');

})

const deleteTeam = asyncHandler(async function (req, res) {
    const { uuid } = req.params;
    const InviterUuid = req.user.uuid;

    if (!uuid) {
        res.status(400);
        throw new Error('Select a teammate to delete.')
    }
    const data = Team.delete(InviterUuid, uuid);

    if (!data) {
        res.status(400);
        throw new Error(data.message || 'Something went wrong.')
    }

    res.status(200);
    responseHandler(res, null, data.message || 'Deleted');
})


module.exports = { sendTeamInvite, fetchInviteDetails, acceptInvite, declineInvite, fetchTeams, updateTeam, deleteTeam }
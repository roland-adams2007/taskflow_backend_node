const express = require('express');
const validateTokenHandler = require('../middleware/validateTokenHandler');
const { sendTeamInvite, fetchInviteDetails, acceptInvite, declineInvite, fetchTeams, updateTeam, deleteTeam } = require('../controllers/teamController');
const router = express.Router();

router.post('/invite', validateTokenHandler, sendTeamInvite);
router.get('/invite', fetchInviteDetails);
router.post('/accept-invite', validateTokenHandler, acceptInvite);
router.post('/decline-invite', validateTokenHandler, declineInvite);
router.get('/', validateTokenHandler, fetchTeams);
router.route('/:uuid').post(validateTokenHandler, updateTeam).delete(validateTokenHandler, deleteTeam);

module.exports = router;
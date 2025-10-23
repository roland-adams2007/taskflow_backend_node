const express = require('express');
const validateTokenHandler = require('../middleware/validateTokenHandler');
const { createProject, getAllProjects, getProjectTeam, getProjectDetails, getComment, addComment, addTeam } = require('../controllers/projectController');
const router = express.Router();

router.post('/add', validateTokenHandler, createProject);
router.get('/', validateTokenHandler, getAllProjects);
router.get('/team/:uuid', validateTokenHandler, getProjectTeam);
router.get('/:projectId', validateTokenHandler, getProjectDetails);
router.route('/comment').post(validateTokenHandler, addComment);
router.route('/s/comment').get(validateTokenHandler, getComment);
router.post('/add-team', validateTokenHandler, addTeam);

module.exports = router;
const express = require('express');
const validateTokenHandler = require('../middleware/validateTokenHandler');
const { createTask, getTaskCounts, getTaskDetails, getTasks, getCalander } = require('../controllers/taskController');
const router = express.Router();

router.post('/add', validateTokenHandler, createTask)
router.get('/', validateTokenHandler, getTasks)
router.get('/:taskId', validateTokenHandler, getTaskDetails)
router.get('/counts', validateTokenHandler, getTaskCounts)
router.get('/t/calendar', validateTokenHandler, getCalander)
module.exports = router;
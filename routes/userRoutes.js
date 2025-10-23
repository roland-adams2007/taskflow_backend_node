const express = require('express');
const validateTokenHandler = require('../middleware/validateTokenHandler');
const { loginUser, regUser, currentUser, logoutUser } = require('../controllers/userController');
const router = express.Router();


router.post('/login', loginUser);
router.post('/register', regUser);
router.get('/current', validateTokenHandler, currentUser);
router.post('/logout', validateTokenHandler, logoutUser);

module.exports = router;
const express = require('express');

const { listPublicSessions } = require('../controllers/sessionController');

const router = express.Router();

router.get('/', listPublicSessions);

module.exports = router;

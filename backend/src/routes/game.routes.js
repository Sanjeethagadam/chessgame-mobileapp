const express = require('express');
const gameController = require('../controllers/gameController');
const authenticate = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/history', authenticate, gameController.getHistory);
router.post('/computer-result', authenticate, gameController.saveComputerResult);
router.get('/:id', authenticate, gameController.getGameById);

module.exports = router;

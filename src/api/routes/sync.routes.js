const express = require('express');
const router = express.Router();
const syncController = require('../controllers/sync.controller');

router.post('/routestar', syncController.syncFromRouteStar);

router.post('/goaudits', syncController.syncToGoAudits);

router.post('/goaudits/customer/:customerId', syncController.syncSingleCustomerToGoAudits);

router.post('/full', syncController.fullSync);

module.exports = router;

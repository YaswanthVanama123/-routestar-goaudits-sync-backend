const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');

router.get('/', customerController.getAllCustomers);

router.get('/stats', customerController.getStats);

router.post('/sync', customerController.syncFromRouteStar);

router.get('/:id', customerController.getCustomerById);

router.put('/:id', customerController.updateCustomer);

router.delete('/:id', customerController.deleteCustomer);

module.exports = router;

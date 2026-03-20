const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customer.controller');
const { validatePagination } = require('../middlewares');

router.get('/', validatePagination, customerController.getAllCustomers);

router.get('/search', validatePagination, customerController.searchCustomers);

router.get('/stats', customerController.getStats);

router.get('/export', customerController.exportCustomers);

router.get('/:id', customerController.getCustomerById);

router.post('/', customerController.createCustomer);

router.put('/:id', customerController.updateCustomer);

router.patch('/:id/mark-synced', customerController.markAsSynced);

router.delete('/:id', customerController.deleteCustomer);

module.exports = router;

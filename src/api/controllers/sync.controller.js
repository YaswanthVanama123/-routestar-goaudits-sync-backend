const syncToGoAuditsUseCase = require('../../core/use-cases/syncToGoAudits.useCase');
const syncRouteStarCustomersUseCase = require('../../core/use-cases/syncRouteStarCustomers.useCase');
const { ApiResponse, AsyncHandler } = require('../../shared/utils');

class SyncController {
  syncFromRouteStar = AsyncHandler.wrap(async (req, res) => {
    const result = await syncRouteStarCustomersUseCase.execute();

    res.json(
      ApiResponse.success(
        result,
        `RouteStar sync completed: ${result.successCount} customers processed`
      )
    );
  });

  syncToGoAudits = AsyncHandler.wrap(async (req, res) => {
    const result = await syncToGoAuditsUseCase.execute();

    res.json(
      ApiResponse.success(
        result,
        `GoAudits sync completed: ${result.created} created, ${result.skipped} skipped`
      )
    );
  });

  syncSingleCustomerToGoAudits = AsyncHandler.wrap(async (req, res) => {
    const { customerId } = req.params;
    const result = await syncToGoAuditsUseCase.syncSingleCustomer(customerId);

    res.json(
      ApiResponse.success(
        result,
        `Customer ${result.action === 'created' ? 'synced' : 'already exists'} in GoAudits`
      )
    );
  });

  fullSync = AsyncHandler.wrap(async (req, res) => {
    const routeStarResult = await syncRouteStarCustomersUseCase.execute();

    const goAuditsResult = await syncToGoAuditsUseCase.execute();

    res.json(
      ApiResponse.success(
        {
          routeStar: routeStarResult,
          goAudits: goAuditsResult,
        },
        'Full sync completed successfully'
      )
    );
  });
}

module.exports = new SyncController();

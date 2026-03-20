class CustomerDTO {
  constructor(customer) {
    this.id = customer._id?.toString();
    this.routestarId = customer.routestarId;
    this.customerName = customer.customerName;
    this.address = customer.address;
    this.city = customer.city;
    this.state = customer.state;
    this.zip = customer.zip;
    this.phone = customer.phone;
    this.email = customer.email;
    this.company = customer.company;
    this.active = customer.active;
    this.paperless = customer.paperless;
    this.grouping = customer.grouping;
    this.onRoute = customer.onRoute;
    this.created = customer.created;
    this.syncedToGoAudits = customer.syncedToGoAudits;
    this.goAuditsCompanyId = customer.goAuditsCompanyId;
    this.lastSyncedAt = customer.lastSyncedAt;
    this.syncError = customer.syncError;
    this.createdAt = customer.createdAt;
    this.updatedAt = customer.updatedAt;
  }

  static fromModel(customer) {
    return new CustomerDTO(customer);
  }

  static fromModelArray(customers) {
    return customers.map(customer => new CustomerDTO(customer));
  }

  toSummary() {
    return {
      id: this.id,
      customerName: this.customerName,
      company: this.company,
      city: this.city,
      state: this.state,
      active: this.active,
      syncedToGoAudits: this.syncedToGoAudits,
    };
  }
}

class CreateCustomerDTO {
  constructor(data) {
    this.routestarId = data.routestarId;
    this.customerName = data.customerName;
    this.address = data.address;
    this.city = data.city;
    this.state = data.state;
    this.zip = data.zip;
    this.phone = data.phone;
    this.email = data.email;
    this.company = data.company;
    this.active = data.active !== undefined ? data.active : true;
    this.paperless = data.paperless || false;
    this.grouping = data.grouping;
    this.onRoute = data.onRoute;
    this.created = data.created;
  }
}

class UpdateCustomerDTO {
  constructor(data) {
    if (data.customerName !== undefined) this.customerName = data.customerName;
    if (data.address !== undefined) this.address = data.address;
    if (data.city !== undefined) this.city = data.city;
    if (data.state !== undefined) this.state = data.state;
    if (data.zip !== undefined) this.zip = data.zip;
    if (data.phone !== undefined) this.phone = data.phone;
    if (data.email !== undefined) this.email = data.email;
    if (data.company !== undefined) this.company = data.company;
    if (data.active !== undefined) this.active = data.active;
    if (data.paperless !== undefined) this.paperless = data.paperless;
    if (data.grouping !== undefined) this.grouping = data.grouping;
    if (data.onRoute !== undefined) this.onRoute = data.onRoute;
  }
}

module.exports = {
  CustomerDTO,
  CreateCustomerDTO,
  UpdateCustomerDTO,
};

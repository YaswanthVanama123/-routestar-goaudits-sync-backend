const axios = require('axios');
const FormData = require('form-data');
const { ExternalAPIError } = require('../../shared/errors');
const { Logger } = require('../../shared/utils');

class BiginAPIService {
  constructor() {
    this.baseUrl = 'https://www.zohoapis.com/bigin/v1';
    this.authUrl = 'https://accounts.zoho.com/oauth/v2/token';
    this.clientId = process.env.BIGIN_CLIENT_ID;
    this.clientSecret = process.env.BIGIN_CLIENT_SECRET;
    this.refreshToken = process.env.BIGIN_REFRESH_TOKEN;
    this.accessToken = null;
    this.tokenExpiry = null;
    this.requestCount = 0;
    this.resetTime = Date.now() + 60000; // Rate limit resets every minute
  }

  /**
   * Authenticate with Bigin using refresh token (OAuth 2.0)
   */
  async authenticate() {
    try {
      Logger.info('Authenticating with Bigin API using refresh token');

      if (!this.clientId || !this.clientSecret || !this.refreshToken) {
        throw new Error('Missing Bigin OAuth credentials in environment variables');
      }

      const response = await axios.post(this.authUrl, null, {
        params: {
          refresh_token: this.refreshToken,
          client_id: this.clientId,
          client_secret: this.clientSecret,
          grant_type: 'refresh_token',
        },
      });

      this.accessToken = response.data.access_token;
      const expiresIn = response.data.expires_in || 3600; // Default: 1 hour
      this.tokenExpiry = Date.now() + (expiresIn * 1000);

      Logger.info('Bigin API authentication successful', { expiresIn });
      return this.accessToken;
    } catch (error) {
      Logger.error('Bigin API authentication failed', { error: error.message });
      throw new ExternalAPIError('Bigin', 'Authentication failed', error);
    }
  }

  /**
   * Ensure authentication before making API requests
   */
  async ensureAuthenticated() {
    if (!this.accessToken || Date.now() >= this.tokenExpiry) {
      await this.authenticate();
    }
    return this.accessToken;
  }

  /**
   * Rate limiting mechanism (100 calls/minute for Bigin)
   */
  async waitForRateLimit() {
    // Reset counter if minute has passed
    if (Date.now() >= this.resetTime) {
      this.requestCount = 0;
      this.resetTime = Date.now() + 60000;
    }

    // If approaching limit, wait for reset
    if (this.requestCount >= 95) { // Leave 5 calls buffer
      const waitTime = this.resetTime - Date.now();
      Logger.warn('Bigin API rate limit approaching, waiting', { waitTime });
      await new Promise(resolve => setTimeout(resolve, waitTime));
      this.requestCount = 0;
      this.resetTime = Date.now() + 60000;
    }

    this.requestCount++;
  }

  /**
   * Make API request with retry logic
   */
  async makeRequest(endpoint, method = 'GET', data = null, params = null, retryCount = 0) {
    try {
      await this.ensureAuthenticated();
      await this.waitForRateLimit();

      const config = {
        method,
        url: `${this.baseUrl}${endpoint}`,
        headers: {
          'Authorization': `Zoho-oauthtoken ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
      };

      if (data) config.data = data;
      if (params) config.params = params;

      const response = await axios(config);
      return response.data;
    } catch (error) {
      // Retry logic for rate limit errors (429) and server errors (5xx)
      if ((error.response?.status === 429 || error.response?.status >= 500) && retryCount < 3) {
        const backoffTime = Math.pow(2, retryCount) * 1000; // Exponential backoff
        Logger.warn('Bigin API request failed, retrying', { endpoint, retryCount, backoffTime });
        await new Promise(resolve => setTimeout(resolve, backoffTime));
        return this.makeRequest(endpoint, method, data, params, retryCount + 1);
      }

      // Re-authenticate on 401/403 and retry once
      if ((error.response?.status === 401 || error.response?.status === 403) && retryCount === 0) {
        Logger.warn('Bigin API authentication expired, re-authenticating');
        this.accessToken = null;
        return this.makeRequest(endpoint, method, data, params, 1);
      }

      Logger.error('Bigin API request failed', { endpoint, method, error: error.message });
      throw new ExternalAPIError('Bigin', `API request failed: ${endpoint}`, error);
    }
  }

  /**
   * Search for a contact by exact company name match
   */
  async searchContactByCompanyName(companyName) {
    try {
      Logger.info('Searching Bigin contact by company name', { companyName });

      // Bigin search API uses ZOQL (Zoho Query Language)
      // Escape single quotes in company name for ZOQL query
      const escapedCompanyName = companyName.replace(/'/g, "\\'");
      const searchCriteria = `(Company:equals:${escapedCompanyName})`;

      const response = await this.makeRequest('/Contacts/search', 'GET', null, {
        criteria: searchCriteria,
        per_page: 10,
      });

      if (response.data && response.data.length > 0) {
        Logger.info('Contact found in Bigin', { companyName, contactId: response.data[0].id });
        return response.data[0]; // Return first exact match
      }

      Logger.info('No contact found in Bigin', { companyName });
      return null;
    } catch (error) {
      Logger.error('Failed to search contact in Bigin', { companyName, error: error.message });
      throw error;
    }
  }

  /**
   * Get contact details by ID
   */
  async getContactById(contactId) {
    try {
      Logger.info('Fetching Bigin contact by ID', { contactId });
      const response = await this.makeRequest(`/Contacts/${contactId}`, 'GET');
      Logger.info('Contact fetched successfully', { contactId });
      return response.data ? response.data[0] : response;
    } catch (error) {
      Logger.error('Failed to fetch contact from Bigin', { contactId, error: error.message });
      throw error;
    }
  }

  /**
   * Create a new contact in Bigin
   */
  async createContact(contactData) {
    try {
      Logger.info('Creating new contact in Bigin', { contactData });
      const response = await this.makeRequest('/Contacts', 'POST', { data: [contactData] });
      Logger.info('Contact created successfully', { contactId: response.data?.[0]?.details?.id });
      return response.data[0];
    } catch (error) {
      Logger.error('Failed to create contact in Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Update existing contact in Bigin
   */
  async updateContact(contactId, contactData) {
    try {
      Logger.info('Updating contact in Bigin', { contactId });
      const response = await this.makeRequest(`/Contacts/${contactId}`, 'PUT', { data: [contactData] });
      Logger.info('Contact updated successfully', { contactId });
      return response.data[0];
    } catch (error) {
      Logger.error('Failed to update contact in Bigin', { contactId, error: error.message });
      throw error;
    }
  }

  /**
   * Upload file attachment to Bigin contact
   */
  async uploadAttachment(contactId, fileBuffer, fileName, fileType = 'application/pdf') {
    try {
      Logger.info('Uploading attachment to Bigin contact', { contactId, fileName, fileSize: fileBuffer.length });

      // Validate file size (Bigin max: 25MB)
      const maxSize = 25 * 1024 * 1024; // 25MB in bytes
      if (fileBuffer.length > maxSize) {
        throw new Error(`File size ${fileBuffer.length} bytes exceeds Bigin limit of 25MB`);
      }

      // Sanitize filename (remove special characters except dots and hyphens)
      const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');

      // Create multipart form data
      const form = new FormData();
      form.append('file', fileBuffer, {
        filename: sanitizedFileName,
        contentType: fileType,
      });

      await this.ensureAuthenticated();
      await this.waitForRateLimit();

      const response = await axios.post(
        `${this.baseUrl}/Contacts/${contactId}/Attachments`,
        form,
        {
          headers: {
            ...form.getHeaders(),
            'Authorization': `Zoho-oauthtoken ${this.accessToken}`,
          },
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
        }
      );

      Logger.info('Attachment uploaded successfully', { contactId, fileName });
      return response.data;
    } catch (error) {
      Logger.error('Failed to upload attachment to Bigin', { contactId, fileName, error: error.message });
      throw new ExternalAPIError('Bigin', 'Failed to upload attachment', error);
    }
  }

  /**
   * Get attachments for a contact
   */
  async getAttachments(contactId) {
    try {
      Logger.info('Fetching attachments for Bigin contact', { contactId });
      const response = await this.makeRequest(`/Contacts/${contactId}/Attachments`, 'GET');
      Logger.info('Attachments fetched successfully', { contactId, count: response.data?.length || 0 });
      return response.data;
    } catch (error) {
      Logger.error('Failed to fetch attachments from Bigin', { contactId, error: error.message });
      throw error;
    }
  }

  /**
   * Test connection to Bigin API
   */
  async testConnection() {
    try {
      Logger.info('Testing Bigin API connection');
      await this.ensureAuthenticated();

      // Try to get organization info as a simple test
      const response = await this.makeRequest('/org', 'GET');

      Logger.info('Bigin API connection test successful');
      return {
        success: true,
        message: 'Successfully connected to Bigin API',
        organization: response.org?.[0]?.company_name || 'Unknown',
      };
    } catch (error) {
      Logger.error('Bigin API connection test failed', { error: error.message });
      return {
        success: false,
        message: `Connection failed: ${error.message}`,
      };
    }
  }

  // ==================== CONTACTS MODULE ====================

  /**
   * List all contacts with pagination and filters
   */
  async listAllContacts(options = {}) {
    try {
      const { page = 1, perPage = 200, sortBy, sortOrder, fields } = options;
      Logger.info('Listing all Bigin contacts', { page, perPage });

      const params = {
        page,
        per_page: perPage,
      };

      if (sortBy) params.sort_by = sortBy;
      if (sortOrder) params.sort_order = sortOrder;
      if (fields) params.fields = fields;

      const response = await this.makeRequest('/Contacts', 'GET', null, params);
      Logger.info('Contacts listed successfully', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to list contacts from Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Search contacts with flexible criteria
   */
  async searchContacts(searchText, options = {}) {
    try {
      const { page = 1, perPage = 200 } = options;
      Logger.info('Searching Bigin contacts', { searchText });

      const params = {
        criteria: searchText,
        page,
        per_page: perPage,
      };

      const response = await this.makeRequest('/Contacts/search', 'GET', null, params);
      Logger.info('Contact search completed', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to search contacts in Bigin', { searchText, error: error.message });
      throw error;
    }
  }

  /**
   * Get related records for a contact (deals, notes, tasks, etc.)
   */
  async getContactRelatedRecords(contactId, relatedModule) {
    try {
      Logger.info('Fetching related records for contact', { contactId, relatedModule });
      const response = await this.makeRequest(`/Contacts/${contactId}/${relatedModule}`, 'GET');
      Logger.info('Related records fetched successfully', { contactId, relatedModule });
      return response;
    } catch (error) {
      Logger.error('Failed to fetch related records', { contactId, relatedModule, error: error.message });
      throw error;
    }
  }

  // ==================== COMPANIES MODULE ====================

  /**
   * List all companies with pagination
   */
  async listAllCompanies(options = {}) {
    try {
      const { page = 1, perPage = 200, sortBy, sortOrder } = options;
      Logger.info('Listing all Bigin companies', { page, perPage });

      const params = {
        page,
        per_page: perPage,
      };

      if (sortBy) params.sort_by = sortBy;
      if (sortOrder) params.sort_order = sortOrder;

      const response = await this.makeRequest('/Companies', 'GET', null, params);
      Logger.info('Companies listed successfully', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to list companies from Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Get company details by ID
   */
  async getCompanyById(companyId) {
    try {
      Logger.info('Fetching Bigin company by ID', { companyId });
      const response = await this.makeRequest(`/Companies/${companyId}`, 'GET');
      Logger.info('Company fetched successfully', { companyId });
      return response.data ? response.data[0] : response;
    } catch (error) {
      Logger.error('Failed to fetch company from Bigin', { companyId, error: error.message });
      throw error;
    }
  }

  /**
   * Search companies
   */
  async searchCompanies(searchText, options = {}) {
    try {
      const { page = 1, perPage = 200 } = options;
      Logger.info('Searching Bigin companies', { searchText });

      const params = {
        criteria: searchText,
        page,
        per_page: perPage,
      };

      const response = await this.makeRequest('/Companies/search', 'GET', null, params);
      Logger.info('Company search completed', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to search companies in Bigin', { searchText, error: error.message });
      throw error;
    }
  }

  // ==================== PRODUCTS MODULE ====================

  /**
   * List all products
   */
  async listAllProducts(options = {}) {
    try {
      const { page = 1, perPage = 200, sortBy, sortOrder } = options;
      Logger.info('Listing all Bigin products', { page, perPage });

      const params = {
        page,
        per_page: perPage,
      };

      if (sortBy) params.sort_by = sortBy;
      if (sortOrder) params.sort_order = sortOrder;

      const response = await this.makeRequest('/Products', 'GET', null, params);
      Logger.info('Products listed successfully', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to list products from Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Get product details by ID
   */
  async getProductById(productId) {
    try {
      Logger.info('Fetching Bigin product by ID', { productId });
      const response = await this.makeRequest(`/Products/${productId}`, 'GET');
      Logger.info('Product fetched successfully', { productId });
      return response.data ? response.data[0] : response;
    } catch (error) {
      Logger.error('Failed to fetch product from Bigin', { productId, error: error.message });
      throw error;
    }
  }

  /**
   * Search products
   */
  async searchProducts(searchText, options = {}) {
    try {
      const { page = 1, perPage = 200 } = options;
      Logger.info('Searching Bigin products', { searchText });

      const params = {
        criteria: searchText,
        page,
        per_page: perPage,
      };

      const response = await this.makeRequest('/Products/search', 'GET', null, params);
      Logger.info('Product search completed', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to search products in Bigin', { searchText, error: error.message });
      throw error;
    }
  }

  // ==================== PIPELINES MODULE ====================

  /**
   * List all pipelines
   */
  async listAllPipelines() {
    try {
      Logger.info('Listing all Bigin pipelines');
      const response = await this.makeRequest('/Pipelines', 'GET');
      Logger.info('Pipelines listed successfully', { count: response.pipelines?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to list pipelines from Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Get pipeline details by ID
   */
  async getPipelineById(pipelineId) {
    try {
      Logger.info('Fetching Bigin pipeline by ID', { pipelineId });
      const response = await this.makeRequest(`/Pipelines/${pipelineId}`, 'GET');
      Logger.info('Pipeline fetched successfully', { pipelineId });
      return response;
    } catch (error) {
      Logger.error('Failed to fetch pipeline from Bigin', { pipelineId, error: error.message });
      throw error;
    }
  }

  // ==================== DEALS MODULE ====================

  /**
   * List all deals
   */
  async listAllDeals(options = {}) {
    try {
      const { page = 1, perPage = 200, sortBy, sortOrder } = options;
      Logger.info('Listing all Bigin deals', { page, perPage });

      const params = {
        page,
        per_page: perPage,
      };

      if (sortBy) params.sort_by = sortBy;
      if (sortOrder) params.sort_order = sortOrder;

      const response = await this.makeRequest('/Deals', 'GET', null, params);
      Logger.info('Deals listed successfully', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to list deals from Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Get deal details by ID
   */
  async getDealById(dealId) {
    try {
      Logger.info('Fetching Bigin deal by ID', { dealId });
      const response = await this.makeRequest(`/Deals/${dealId}`, 'GET');
      Logger.info('Deal fetched successfully', { dealId });
      return response.data ? response.data[0] : response;
    } catch (error) {
      Logger.error('Failed to fetch deal from Bigin', { dealId, error: error.message });
      throw error;
    }
  }

  /**
   * Search deals
   */
  async searchDeals(searchText, options = {}) {
    try {
      const { page = 1, perPage = 200 } = options;
      Logger.info('Searching Bigin deals', { searchText });

      const params = {
        criteria: searchText,
        page,
        per_page: perPage,
      };

      const response = await this.makeRequest('/Deals/search', 'GET', null, params);
      Logger.info('Deal search completed', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to search deals in Bigin', { searchText, error: error.message });
      throw error;
    }
  }

  // ==================== NOTES MODULE ====================

  /**
   * Get notes for a module record (Contact, Company, Deal)
   */
  async getNotes(moduleName, recordId, options = {}) {
    try {
      const { page = 1, perPage = 200 } = options;
      Logger.info('Fetching notes', { moduleName, recordId });

      const params = {
        page,
        per_page: perPage,
      };

      const response = await this.makeRequest(`/${moduleName}/${recordId}/Notes`, 'GET', null, params);
      Logger.info('Notes fetched successfully', { moduleName, recordId, count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to fetch notes from Bigin', { moduleName, recordId, error: error.message });
      throw error;
    }
  }

  /**
   * Get note details by ID
   */
  async getNoteById(noteId) {
    try {
      Logger.info('Fetching Bigin note by ID', { noteId });
      const response = await this.makeRequest(`/Notes/${noteId}`, 'GET');
      Logger.info('Note fetched successfully', { noteId });
      return response.data ? response.data[0] : response;
    } catch (error) {
      Logger.error('Failed to fetch note from Bigin', { noteId, error: error.message });
      throw error;
    }
  }

  // ==================== TASKS MODULE ====================

  /**
   * List all tasks
   */
  async listAllTasks(options = {}) {
    try {
      const { page = 1, perPage = 200, sortBy, sortOrder } = options;
      Logger.info('Listing all Bigin tasks', { page, perPage });

      const params = {
        page,
        per_page: perPage,
      };

      if (sortBy) params.sort_by = sortBy;
      if (sortOrder) params.sort_order = sortOrder;

      const response = await this.makeRequest('/Tasks', 'GET', null, params);
      Logger.info('Tasks listed successfully', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to list tasks from Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Get task details by ID
   */
  async getTaskById(taskId) {
    try {
      Logger.info('Fetching Bigin task by ID', { taskId });
      const response = await this.makeRequest(`/Tasks/${taskId}`, 'GET');
      Logger.info('Task fetched successfully', { taskId });
      return response.data ? response.data[0] : response;
    } catch (error) {
      Logger.error('Failed to fetch task from Bigin', { taskId, error: error.message });
      throw error;
    }
  }

  // ==================== EVENTS MODULE ====================

  /**
   * List all events
   */
  async listAllEvents(options = {}) {
    try {
      const { page = 1, perPage = 200, sortBy, sortOrder } = options;
      Logger.info('Listing all Bigin events', { page, perPage });

      const params = {
        page,
        per_page: perPage,
      };

      if (sortBy) params.sort_by = sortBy;
      if (sortOrder) params.sort_order = sortOrder;

      const response = await this.makeRequest('/Events', 'GET', null, params);
      Logger.info('Events listed successfully', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to list events from Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Get event details by ID
   */
  async getEventById(eventId) {
    try {
      Logger.info('Fetching Bigin event by ID', { eventId });
      const response = await this.makeRequest(`/Events/${eventId}`, 'GET');
      Logger.info('Event fetched successfully', { eventId });
      return response.data ? response.data[0] : response;
    } catch (error) {
      Logger.error('Failed to fetch event from Bigin', { eventId, error: error.message });
      throw error;
    }
  }

  // ==================== CALLS MODULE ====================

  /**
   * List all calls
   */
  async listAllCalls(options = {}) {
    try {
      const { page = 1, perPage = 200, sortBy, sortOrder } = options;
      Logger.info('Listing all Bigin calls', { page, perPage });

      const params = {
        page,
        per_page: perPage,
      };

      if (sortBy) params.sort_by = sortBy;
      if (sortOrder) params.sort_order = sortOrder;

      const response = await this.makeRequest('/Calls', 'GET', null, params);
      Logger.info('Calls listed successfully', { count: response.data?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to list calls from Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Get call details by ID
   */
  async getCallById(callId) {
    try {
      Logger.info('Fetching Bigin call by ID', { callId });
      const response = await this.makeRequest(`/Calls/${callId}`, 'GET');
      Logger.info('Call fetched successfully', { callId });
      return response.data ? response.data[0] : response;
    } catch (error) {
      Logger.error('Failed to fetch call from Bigin', { callId, error: error.message });
      throw error;
    }
  }

  // ==================== USERS MODULE ====================

  /**
   * List all users
   */
  async listAllUsers(options = {}) {
    try {
      const { type = 'AllUsers', page = 1, perPage = 200 } = options;
      Logger.info('Listing all Bigin users', { type, page, perPage });

      const params = {
        type,
        page,
        per_page: perPage,
      };

      const response = await this.makeRequest('/users', 'GET', null, params);
      Logger.info('Users listed successfully', { count: response.users?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to list users from Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Get user details by ID
   */
  async getUserById(userId) {
    try {
      Logger.info('Fetching Bigin user by ID', { userId });
      const response = await this.makeRequest(`/users/${userId}`, 'GET');
      Logger.info('User fetched successfully', { userId });
      return response.users ? response.users[0] : response;
    } catch (error) {
      Logger.error('Failed to fetch user from Bigin', { userId, error: error.message });
      throw error;
    }
  }

  // ==================== SETTINGS MODULE ====================

  /**
   * Get organization details
   */
  async getOrgDetails() {
    try {
      Logger.info('Fetching organization details');
      const response = await this.makeRequest('/org', 'GET');
      Logger.info('Organization details fetched successfully');
      return response.org ? response.org[0] : response;
    } catch (error) {
      Logger.error('Failed to fetch organization details', { error: error.message });
      throw error;
    }
  }

  /**
   * Get all modules
   */
  async getModules() {
    try {
      Logger.info('Fetching all modules');
      const response = await this.makeRequest('/settings/modules', 'GET');
      Logger.info('Modules fetched successfully', { count: response.modules?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to fetch modules from Bigin', { error: error.message });
      throw error;
    }
  }

  /**
   * Get fields for a module
   */
  async getModuleFields(moduleName) {
    try {
      Logger.info('Fetching module fields', { moduleName });
      const response = await this.makeRequest(`/settings/fields`, 'GET', null, { module: moduleName });
      Logger.info('Module fields fetched successfully', { moduleName, count: response.fields?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to fetch module fields from Bigin', { moduleName, error: error.message });
      throw error;
    }
  }

  /**
   * Get custom views for a module
   */
  async getCustomViews(moduleName) {
    try {
      Logger.info('Fetching custom views', { moduleName });
      const response = await this.makeRequest(`/settings/custom_views`, 'GET', null, { module: moduleName });
      Logger.info('Custom views fetched successfully', { moduleName, count: response.custom_views?.length || 0 });
      return response;
    } catch (error) {
      Logger.error('Failed to fetch custom views from Bigin', { moduleName, error: error.message });
      throw error;
    }
  }

  /**
   * Get related lists for a module
   */
  async getRelatedLists(moduleName) {
    try {
      Logger.info('Fetching related lists', { moduleName });
      const response = await this.makeRequest(`/settings/related_lists`, 'GET', null, { module: moduleName });
      Logger.info('Related lists fetched successfully', { moduleName });
      return response;
    } catch (error) {
      Logger.error('Failed to fetch related lists from Bigin', { moduleName, error: error.message });
      throw error;
    }
  }
}

module.exports = new BiginAPIService();

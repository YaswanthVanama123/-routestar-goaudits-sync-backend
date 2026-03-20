const axios = require('axios');
const { ExternalAPIError } = require('../../shared/errors');
const { Logger } = require('../../shared/utils');

class GoAuditsAPIService {
  constructor() {
    this.baseUrl = process.env.GOAUDITS_API_BASE_URL || 'https://api.goaudits.com/v1';
    this.username = process.env.GOAUDITS_EMAIL;
    this.password = process.env.GOAUDITS_PASSWORD;
    this.accessToken = null;
    this.tokenExpiry = null;

    // Log the base URL for debugging
    Logger.info('GoAudits API Service initialized', {
      baseUrl: this.baseUrl,
      username: this.username ? 'SET' : 'MISSING'
    });
  }

  async authenticate() {
    try {
      Logger.info('Authenticating with GoAudits API');

      // Documentation specifies: { "user_name": "...", "usr_pwd": "..." }
      const response = await axios.post(`${this.baseUrl}/api/auth/authenticate`, {
        user_name: this.username,
        usr_pwd: this.password,
      });

      // Debug: Log the full response structure
      Logger.info('Auth response received:', {
        status: response.status,
        dataKeys: Object.keys(response.data || {}),
        fullData: response.data
      });

      this.accessToken = response.data.authToken || response.data.access_token || response.data.token || response.data.accessToken;

      // Debug: Verify token extraction
      if (this.accessToken) {
        Logger.info('Token extracted successfully', {
          tokenLength: this.accessToken.length,
          tokenPrefix: this.accessToken.substring(0, 20) + '...'
        });
      } else {
        Logger.error('NO TOKEN EXTRACTED - response.data structure:', response.data);
      }

      const expiresIn = response.data.expires_in || 3600;
      this.tokenExpiry = Date.now() + (expiresIn * 1000);

      Logger.info('GoAudits API authentication successful');
      return this.accessToken;
    } catch (error) {
      Logger.error('GoAudits API authentication failed', { error: error.message });
      throw new ExternalAPIError('GoAudits', 'Authentication failed', error);
    }
  }

  async ensureAuthenticated() {
    if (!this.accessToken || Date.now() >= this.tokenExpiry) {
      await this.authenticate();
    }
    return this.accessToken;
  }

  async makeRequest(endpoint, method = 'GET', data = null, params = null) {
    try {
      await this.ensureAuthenticated();

      // Debug: Log token status before making request
      Logger.info('Making API request', {
        endpoint,
        method,
        hasToken: !!this.accessToken,
        tokenPrefix: this.accessToken ? this.accessToken.substring(0, 20) + '...' : 'NO TOKEN'
      });

      const config = {
        method,
        url: `${this.baseUrl}${endpoint}`,
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
      };

      if (data) {
        config.data = data;
      }

      if (params) {
        config.params = params;
      }

      // Debug: Log full request configuration (without sensitive data)
      Logger.info('Request config:', {
        url: config.url,
        method: config.method,
        headers: {
          ...config.headers,
          Authorization: config.headers.Authorization ? config.headers.Authorization.substring(0, 30) + '...' : 'MISSING'
        },
        hasParams: !!params,
        hasData: !!data
      });

      const response = await axios(config);
      return response.data;
    } catch (error) {
      Logger.error('GoAudits API request failed', {
        endpoint,
        method,
        error: error.message,
        responseStatus: error.response?.status,
        responseData: error.response?.data
      });
      throw new ExternalAPIError('GoAudits', `API request failed: ${endpoint}`, error);
    }
  }

  async getCompaniesList(params = {}) {
    try {
      Logger.info('Fetching companies list from GoAudits API');

      // GoAudits API requires POST with user_name in the body
      const requestBody = {
        user_name: this.username,
        active: params.active || '' // Empty string for all, or specific value to filter
      };

      const data = await this.makeRequest('/audits/getcompanieslist', 'POST', requestBody);
      Logger.info('Companies list fetched', { count: data?.length || 0 });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch companies list', { error: error.message });
      throw error;
    }
  }

  async checkCompanyExists(companyName) {
    try {
      const companies = await this.getCompaniesList();

      const exists = companies.some(company =>
        company.name?.toLowerCase() === companyName.toLowerCase() ||
        company.companyName?.toLowerCase() === companyName.toLowerCase()
      );

      Logger.info('Company existence check via API', { companyName, exists });
      return exists;
    } catch (error) {
      Logger.error('Error checking company existence via API', { error: error.message });
      return false;
    }
  }

  // ==================== AUDITS ENDPOINTS ====================

  /**
   * Get audit details list with date filter
   * @param {Object} params - { start_date, end_date, filterId }
   */
  async getAuditDetails(params = {}) {
    try {
      Logger.info('Fetching audit details from GoAudits API');

      // Default to last 30 days if no dates provided
      const today = new Date();
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(today.getDate() - 30);

      const formatDate = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${month}/${day}/${year}`;
      };

      const requestBody = {
        start_date: params.start_date || formatDate(thirtyDaysAgo),
        end_date: params.end_date || formatDate(today),
        filterId: params.filterId || ''
      };

      Logger.info('Audit details request', { requestBody });
      const data = await this.makeRequest('/audits/getauditdetails', 'POST', requestBody);
      Logger.info('Audit details fetched', { count: data?.length || 0 });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch audit details', { error: error.message });
      throw error;
    }
  }

  /**
   * Get audit details by audit ID
   * @param {string} auditId - Audit ID
   */
  async getAuditDetailsById(auditId) {
    try {
      Logger.info('Fetching audit by ID from GoAudits API', { auditId });
      const requestBody = {
        audit_id: auditId,
        start_date: '',
        end_date: ''
      };
      const data = await this.makeRequest('/audits/getauditdetailsbyid', 'POST', requestBody);
      Logger.info('Audit details fetched', { auditId });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch audit by ID', { auditId, error: error.message });
      throw error;
    }
  }

  /**
   * Get audit summary
   * @param {Object} params - { start_date, end_date, filterId }
   */
  async getAuditSummary(params = {}) {
    try {
      Logger.info('Fetching audit summary from GoAudits API');
      const requestBody = {
        start_date: params.start_date || '',
        end_date: params.end_date || '',
        filterId: params.filterId || ''
      };
      const data = await this.makeRequest('/audits/getauditsummary', 'POST', requestBody);
      Logger.info('Audit summary fetched');
      return data;
    } catch (error) {
      Logger.error('Failed to fetch audit summary', { error: error.message });
      throw error;
    }
  }

  /**
   * Get updated audit details
   * @param {Object} params - { start_date, end_date, filterId }
   */
  async getUpdatedAuditDetails(params = {}) {
    try {
      Logger.info('Fetching updated audit details from GoAudits API');
      const requestBody = {
        start_date: params.start_date || '',
        end_date: params.end_date || '',
        filterId: params.filterId || ''
      };
      const data = await this.makeRequest('/audits/getupdatedauditdetails', 'POST', requestBody);
      Logger.info('Updated audit details fetched', { count: data?.length || 0 });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch updated audit details', { error: error.message });
      throw error;
    }
  }

  /**
   * Get archived audits
   * @param {Object} params - { start_date, end_date, archived }
   */
  async getArchivedAudits(params = {}) {
    try {
      Logger.info('Fetching archived audits from GoAudits API');
      const requestBody = {
        start_date: params.start_date || '',
        end_date: params.end_date || '',
        archived: params.archived || '1'
      };
      const data = await this.makeRequest('/audits/archivedaudits', 'POST', requestBody);
      Logger.info('Archived audits fetched', { count: data?.length || 0 });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch archived audits', { error: error.message });
      throw error;
    }
  }

  /**
   * Get audits count
   * @param {Object} params - { start_date, end_date, filterId }
   */
  async getAuditsCount(params = {}) {
    try {
      Logger.info('Fetching audits count from GoAudits API');
      const requestBody = {
        start_date: params.start_date || '',
        end_date: params.end_date || '',
        filterId: params.filterId || ''
      };
      const data = await this.makeRequest('/audits/getauditscount', 'POST', requestBody);
      Logger.info('Audits count fetched');
      return data;
    } catch (error) {
      Logger.error('Failed to fetch audits count', { error: error.message });
      throw error;
    }
  }

  // ==================== CHECKLISTS ENDPOINT ====================

  /**
   * Get checklists list
   * @param {Object} params - { user_name, active }
   */
  async getChecklists(params = {}) {
    try {
      Logger.info('Fetching checklists from GoAudits API');
      const requestBody = {
        user_name: this.username,
        active: params.active || ''
      };
      const data = await this.makeRequest('/audits/getchecklists', 'POST', requestBody);
      Logger.info('Checklists fetched', { count: data?.length || 0 });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch checklists', { error: error.message });
      throw error;
    }
  }

  // ==================== LOCATIONS ENDPOINT ====================

  /**
   * Get locations list
   * @param {Object} params - { user_name, active }
   */
  async getLocations(params = {}) {
    try {
      Logger.info('Fetching locations from GoAudits API');
      const requestBody = {
        user_name: this.username,
        active: params.active || ''
      };
      const data = await this.makeRequest('/audits/getlocations', 'POST', requestBody);
      Logger.info('Locations fetched', { count: data?.length || 0 });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch locations', { error: error.message });
      throw error;
    }
  }

  // ==================== USERS ENDPOINT ====================

  /**
   * Get user list
   * @param {Object} params - { user_name, active }
   */
  async getUserList(params = {}) {
    try {
      Logger.info('Fetching user list from GoAudits API');
      const requestBody = {
        user_name: this.username,
        active: params.active || ''
      };
      const data = await this.makeRequest('/audits/userlist', 'POST', requestBody);
      Logger.info('User list fetched', { count: data?.length || 0 });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch user list', { error: error.message });
      throw error;
    }
  }

  // ==================== ACTION PLANS ENDPOINTS ====================

  /**
   * Get action plan list
   * @param {Object} params - { start_date, end_date, filterId }
   */
  async getActionPlanList(params = {}) {
    try {
      Logger.info('Fetching action plan list from GoAudits API');
      const requestBody = {
        start_date: params.start_date || '',
        end_date: params.end_date || '',
        filterId: params.filterId || ''
      };
      const data = await this.makeRequest('/audits/getactionplanlist', 'POST', requestBody);
      Logger.info('Action plan list fetched', { count: data?.length || 0 });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch action plan list', { error: error.message });
      throw error;
    }
  }

  /**
   * Get action plan details by audit ID
   * @param {string} auditId - Audit ID
   */
  async getActionPlanDetails(auditId) {
    try {
      Logger.info('Fetching action plan details from GoAudits API');
      const requestBody = {
        audit_id: auditId
      };
      const data = await this.makeRequest('/audits/getactionplandetails', 'POST', requestBody);
      Logger.info('Action plan details fetched');
      return data;
    } catch (error) {
      Logger.error('Failed to fetch action plan details', { error: error.message });
      throw error;
    }
  }

  /**
   * Get action plan details with images by audit ID
   * @param {string} auditId - Audit ID
   */
  async getActionPlanDetailsWithImages(auditId) {
    try {
      Logger.info('Fetching action plan details with images from GoAudits API');
      const requestBody = {
        audit_id: auditId
      };
      const data = await this.makeRequest('/audits/getactionplandetailsV2', 'POST', requestBody);
      Logger.info('Action plan details with images fetched');
      return data;
    } catch (error) {
      Logger.error('Failed to fetch action plan details with images', { error: error.message });
      throw error;
    }
  }

  /**
   * Get action plan by updated date
   * @param {Object} params - { start_date, end_date }
   */
  async getActionPlanByUpdatedDate(params = {}) {
    try {
      Logger.info('Fetching action plan by updated date from GoAudits API');
      const requestBody = {
        start_date: params.start_date || '',
        end_date: params.end_date || ''
      };
      const data = await this.makeRequest('/audits/getActionPlanByUpdatedDate', 'POST', requestBody);
      Logger.info('Action plan by updated date fetched', { count: data?.length || 0 });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch action plan by updated date', { error: error.message });
      throw error;
    }
  }

  /**
   * Get action plan images by action plan ID
   * @param {string} actionPlanId - Action Plan ID
   */
  async getActionPlanImages(actionPlanId) {
    try {
      Logger.info('Fetching action plan images from GoAudits API', { actionPlanId });
      const data = await this.makeRequest(`/audits/getactionplanimages/${actionPlanId}`, 'POST');
      Logger.info('Action plan images fetched');
      return data;
    } catch (error) {
      Logger.error('Failed to fetch action plan images', { error: error.message });
      throw error;
    }
  }

  // ==================== ADDITIONAL ENDPOINTS ====================

  /**
   * Get report tags data
   * @param {Object} params - { start_date, end_date, filterId }
   */
  async getReportTagsData(params = {}) {
    try {
      Logger.info('Fetching report tags data from GoAudits API');
      const requestBody = {
        start_date: params.start_date || '',
        end_date: params.end_date || '',
        filterId: params.filterId || ''
      };
      const data = await this.makeRequest('/audits/getreportagsdata', 'POST', requestBody);
      Logger.info('Report tags data fetched');
      return data;
    } catch (error) {
      Logger.error('Failed to fetch report tags data', { error: error.message });
      throw error;
    }
  }

  /**
   * Get report tags data by section
   * @param {Object} params - { start_date, end_date, filterId }
   */
  async getReportTagsDataBySection(params = {}) {
    try {
      Logger.info('Fetching report tags data by section from GoAudits API');
      const requestBody = {
        start_date: params.start_date || '',
        end_date: params.end_date || '',
        filterId: params.filterId || ''
      };
      const data = await this.makeRequest('/audits/getreportagsdatabysection', 'POST', requestBody);
      Logger.info('Report tags data by section fetched');
      return data;
    } catch (error) {
      Logger.error('Failed to fetch report tags data by section', { error: error.message });
      throw error;
    }
  }

  /**
   * Get scheduled audits details
   * @param {Object} params - { start_date, end_date, filterId }
   */
  async getScheduledAuditsDetails(params = {}) {
    try {
      Logger.info('Fetching scheduled audits details from GoAudits API');
      const requestBody = {
        start_date: params.start_date || '',
        end_date: params.end_date || '',
        filterId: params.filterId || ''
      };
      const data = await this.makeRequest('/audits/getscheduledauditsdetails', 'POST', requestBody);
      Logger.info('Scheduled audits details fetched');
      return data;
    } catch (error) {
      Logger.error('Failed to fetch scheduled audits details', { error: error.message });
      throw error;
    }
  }

  /**
   * Get location tags list
   * @param {Object} params - { client_name, location_active }
   */
  async getLocationTagsList(params = {}) {
    try {
      Logger.info('Fetching location tags list from GoAudits API');
      const requestBody = {
        client_name: params.client_name || 'All',
        location_active: params.location_active || '1'
      };
      const data = await this.makeRequest('/audits/locationtagslist', 'POST', requestBody);
      Logger.info('Location tags list fetched', { count: data?.length || 0 });
      return data;
    } catch (error) {
      Logger.error('Failed to fetch location tags list', { error: error.message });
      throw error;
    }
  }

  /**
   * Get all companies from GoAudits
   */
  async getAllCompanies() {
    try {
      Logger.info('Fetching all companies from GoAudits');

      // Use the same method as getCompaniesList
      const requestBody = {
        user_name: this.username,
        active: '' // Empty string returns all companies
      };

      const data = await this.makeRequest('/audits/getcompanieslist', 'POST', requestBody);
      Logger.info(`Fetched ${data?.length || 0} companies from GoAudits`);
      return data || [];
    } catch (error) {
      Logger.error('Failed to fetch companies from GoAudits', { error: error.message });
      throw error;
    }
  }
}

module.exports = new GoAuditsAPIService();

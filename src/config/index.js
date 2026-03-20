require('dotenv').config();

module.exports = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',

  database: {
    uri: process.env.MONGODB_URI,
  },

  routeStar: {
    baseUrl: process.env.ROUTESTAR_BASE_URL,
    username: process.env.ROUTESTAR_USERNAME,
    password: process.env.ROUTESTAR_PASSWORD,
    customersUrl: process.env.ROUTESTAR_CUSTOMERS_URL,
  },

  goAudits: {
    apiUrl: process.env.GOAUDITS_API_URL,
    apiKey: process.env.GOAUDITS_API_KEY,
  },

  cors: {
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true,
  },
};

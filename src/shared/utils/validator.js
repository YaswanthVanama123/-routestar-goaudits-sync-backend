const { ValidationError } = require('../errors');

class Validator {
  static isEmail(email) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  }

  static isPhone(phone) {
    const regex = /^[\d\s\-\(\)\+]+$/;
    return regex.test(phone);
  }

  static isUrl(url) {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  static isNotEmpty(value) {
    if (typeof value === 'string') {
      return value.trim().length > 0;
    }
    return value !== null && value !== undefined;
  }

  static isInRange(value, min, max) {
    return value >= min && value <= max;
  }

  static isEnum(value, enumValues) {
    return Object.values(enumValues).includes(value);
  }

  static validateRequired(data, requiredFields) {
    const errors = [];

    for (const field of requiredFields) {
      if (!this.isNotEmpty(data[field])) {
        errors.push({
          field,
          message: `${field} is required`,
        });
      }
    }

    if (errors.length > 0) {
      throw new ValidationError('Validation failed', errors);
    }
  }

  static validateEmail(email, fieldName = 'email') {
    if (email && !this.isEmail(email)) {
      throw new ValidationError('Validation failed', [
        {
          field: fieldName,
          message: `${fieldName} must be a valid email address`,
        },
      ]);
    }
  }

  static validatePhone(phone, fieldName = 'phone') {
    if (phone && !this.isPhone(phone)) {
      throw new ValidationError('Validation failed', [
        {
          field: fieldName,
          message: `${fieldName} must be a valid phone number`,
        },
      ]);
    }
  }

  static sanitize(data, allowedFields) {
    const sanitized = {};
    for (const field of allowedFields) {
      if (data[field] !== undefined) {
        sanitized[field] = data[field];
      }
    }
    return sanitized;
  }
}

module.exports = Validator;

function hasPostgresCode(error, code) {
  let current = error;
  let depth = 0;
  while (current && depth < 8) {
    if (current.code === code) {
      return true;
    }
    current = current.cause || current.originalError || null;
    depth += 1;
  }
  return false;
}

function errorText(error) {
  const parts = [];
  let current = error;
  let depth = 0;
  while (current && depth < 8) {
    parts.push(String(current.message || ''));
    parts.push(String(current.detail || ''));
    current = current.cause || current.originalError || null;
    depth += 1;
  }
  return parts.join('\n');
}

export function isUniqueViolation(error) {
  return hasPostgresCode(error, '23505');
}

export function isForeignKeyViolation(error) {
  return hasPostgresCode(error, '23503');
}

export function isUndefinedTable(error) {
  if (hasPostgresCode(error, '42P01')) {
    return true;
  }
  return /relation .* does not exist/i.test(errorText(error));
}

export function isUndefinedFunction(error) {
  return hasPostgresCode(error, '42883')
    || /function .* does not exist/i.test(errorText(error));
}

export function isAdminGrantSchemaUnavailable(error) {
  if (isUndefinedTable(error) || isUndefinedFunction(error)) {
    return true;
  }
  const text = errorText(error);
  return /admin_email_grants|provision_admin_role|revoke_admin_role/i.test(text)
    && /does not exist|Failed query/i.test(text);
}

export function isDeadlock(error) {
  return hasPostgresCode(error, '40P01');
}

export function isSerializationFailure(error) {
  return hasPostgresCode(error, '40001');
}

export function isLastAdminProtected(error) {
  if (hasPostgresCode(error, 'P0001')) {
    return true;
  }
  return /last administrator/i.test(String(error?.message || ''));
}

export default {
  isUniqueViolation,
  isForeignKeyViolation,
  isUndefinedTable,
  isUndefinedFunction,
  isAdminGrantSchemaUnavailable,
  isDeadlock,
  isSerializationFailure,
  isLastAdminProtected,
};

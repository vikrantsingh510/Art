import postgres from 'postgres';

export async function deleteCertificateRowsForArtworks(artworkIds) {
  const ids = Array.isArray(artworkIds) ? artworkIds.filter(Boolean) : [];
  if (ids.length === 0) {
    return;
  }
  const migrationUrl = process.env.MIGRATION_DATABASE_URL;
  if (!migrationUrl) {
    return;
  }
  const sql = postgres(migrationUrl, { max: 1, ssl: 'require' });
  try {
    await sql`delete from certificate_events where certificate_id in (select id from certificates where artwork_id in ${sql(ids)})`;
    await sql`delete from certificates where artwork_id in ${sql(ids)}`;
  } finally {
    await sql.end({ timeout: 2 });
  }
}

export async function clearCertificateVerifyAttempts() {
  const migrationUrl = process.env.MIGRATION_DATABASE_URL;
  if (!migrationUrl) {
    return;
  }
  const sql = postgres(migrationUrl, { max: 1, ssl: 'require' });
  try {
    await sql`delete from certificate_verify_attempts`;
  } finally {
    await sql.end({ timeout: 2 });
  }
}

export default {
  deleteCertificateRowsForArtworks,
  clearCertificateVerifyAttempts,
};

/**
 * PostgreSQL connection settings, shared by the app and the scripts.
 * DATABASE_CA_CERT holds the provider's CA certificate when it is not publicly trusted,
 * as with Supabase. The server is always verified; there is no insecure fallback.
 */
export function databaseConfig(
  connectionString = process.env.DATABASE_URL,
  caCertificate = process.env.DATABASE_CA_CERT
) {
  if (!connectionString) throw new Error('Set DATABASE_URL.');
  if (!caCertificate?.trim()) return { connectionString };

  // pg lets sslmode in the URL replace the ssl option, which would drop the certificate.
  const url = new URL(connectionString);
  url.searchParams.delete('sslmode');
  return {
    connectionString: url.toString(),
    ssl: { ca: caCertificate.replaceAll('\\n', '\n'), rejectUnauthorized: true },
  };
}

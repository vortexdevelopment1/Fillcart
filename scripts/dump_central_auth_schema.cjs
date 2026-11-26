const { execFileSync } = require('child_process');
const fs = require('fs');

const tables = [
  'User',
  'Credential',
  'Role',
  'Permission',
  'RolePermission',
  'PermissionProfile',
  'ProfilePermission',
  'AdminProfileAssignment',
  'StaffDirectPermission',
  'AdminInvitation',
  'SessionFamily',
  'RefreshToken',
  'ServiceClient',
  'ServicePublicKey',
  'ServiceTokenReplay',
  'AdminBootstrapMarker',
  'AuthAuditLog',
  'OtpChallenge',
  'RateLimitRecord',
];

function dumpSchema(outputFile) {
  const args = [
    'exec',
    'fillcart-postgres',
    'pg_dump',
    '-U',
    'fillcart_user',
    '-d',
    'fillcart',
    '--schema-only',
    ...tables.flatMap((t) => ['-t', `"${t}"`]),
  ];

  const result = execFileSync('docker', args, {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });

  // Strip transient pg_dump comments like timestamps and dump version
  const normalized = result
    .split('\n')
    .filter((line) => !line.startsWith('-- Dumped from') && !line.startsWith('-- Dumped by') && !line.startsWith('\\restrict') && !line.startsWith('\\unrestrict'))
    .join('\n');

  if (outputFile) {
    fs.writeFileSync(outputFile, normalized, 'utf8');
    console.log(`[SchemaDump] Successfully dumped schema of 19 Central Auth tables to ${outputFile} (${normalized.length} bytes)`);
  }
  return normalized;
}

if (require.main === module) {
  const target = process.argv[2] || 'central_auth_schema.sql';
  dumpSchema(target);
}

module.exports = { dumpSchema, tables };

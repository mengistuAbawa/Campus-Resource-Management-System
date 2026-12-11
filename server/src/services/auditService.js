async function writeAudit(db, { actorId = null, action, entityType, entityId = null, metadata = {} }) {
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, metadata)
     VALUES ($1, $2, $3, $4, $5)`,
    [actorId, action, entityType, entityId, metadata],
  );
}

module.exports = { writeAudit };

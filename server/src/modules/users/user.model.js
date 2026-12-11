const pool = require('../../config/database');

const publicColumns = `
  u.id, u.full_name AS "fullName", u.email, u.phone,
  u.campus_id AS "campusId", c.name AS "campusName",
  u.department_id AS "departmentId", d.name AS department,
  u.account_status AS "accountStatus", u.profile,
  sp.student_id AS "studentId", sp.faculty, sp.program, sp.study_level AS "studyLevel",
  sp.academic_year AS "academicYear", sp.semester,
  ep.employee_id AS "employeeId", ep.academic_position AS "academicPosition",
  ep.specialization, ep.qualification, ep.office_number AS "officeNumber",
  ep.technical_specialization AS "technicalSpecialization",
  ep.years_of_experience AS "yearsOfExperience", ep.security_unit AS "securityUnit",
  ep.shift_preference AS "shiftPreference", ep.supervisor,
  r.code AS role, r.name AS "roleName",
  u.created_at AS "createdAt", u.updated_at AS "updatedAt"`;

async function findById(id, db = pool) {
  const result = await db.query(
    `SELECT ${publicColumns}
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN campuses c ON c.id = u.campus_id
     LEFT JOIN departments d ON d.id = u.department_id
     LEFT JOIN student_profiles sp ON sp.user_id=u.id
     LEFT JOIN employee_profiles ep ON ep.user_id=u.id
     LEFT JOIN student_profiles sp ON sp.user_id=u.id
     LEFT JOIN employee_profiles ep ON ep.user_id=u.id
     WHERE u.id = $1`,
    [id],
  );
  return result.rows[0] || null;
}

async function list({ search, status, role, actor, limit, offset }) {
  const values = [];
  const conditions = [];
  if (search) {
    values.push(`%${search}%`);
    conditions.push(`(u.full_name ILIKE $${values.length} OR u.email ILIKE $${values.length})`);
  }
  if (status) {
    values.push(status);
    conditions.push(`u.account_status = $${values.length}`);
  }
  if (role) {
    values.push(role);
    conditions.push(`r.code = $${values.length}`);
  }
  if (actor.role === 'campus_admin') {
    values.push(actor.campusId || '00000000-0000-0000-0000-000000000000');
    conditions.push(`u.campus_id = $${values.length}`);
  }
  values.push(limit, offset);
  const result = await pool.query(
    `SELECT ${publicColumns}
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN campuses c ON c.id = u.campus_id
     LEFT JOIN departments d ON d.id = u.department_id
     ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
     ORDER BY u.created_at DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );
  return result.rows;
}

module.exports = { findById, list };
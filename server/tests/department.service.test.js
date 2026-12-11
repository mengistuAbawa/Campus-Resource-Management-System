jest.mock('../src/config/database', () => ({ connect: jest.fn() }));
jest.mock('../src/services/auditService', () => ({ writeAudit: jest.fn() }));

const pool = require('../src/config/database');
const departmentService = require('../src/modules/departments/department.service');

function createClient(failingQuery) {
  const department = {
    id: 'department-id',
    name: 'Engineering',
    code: 'ENG',
    campusId: null,
    departmentHeadId: null,
  };
  return {
    query: jest.fn(async (sql) => {
      if (sql === 'BEGIN' || sql === 'ROLLBACK' || sql === 'COMMIT') return { rows: [], rowCount: 0 };
      if (sql.startsWith('SELECT d.id')) return { rows: [department], rowCount: 1 };
      if (sql.startsWith('SELECT EXISTS')) return { rows: [{ in_use: false }], rowCount: 1 };
      if (sql.startsWith(failingQuery)) throw { code: '23503' };
      return { rows: [], rowCount: 0 };
    }),
    release: jest.fn(),
  };
}

describe('department foreign-key error mapping', () => {
  const admin = { id: 'admin-id', role: 'super_admin' };

  test('maps update constraint errors as invalid relationships', async () => {
    const client = createClient('UPDATE departments');
    pool.connect.mockResolvedValue(client);

    await expect(departmentService.updateDepartment('department-id', { name: 'Engineering' }, admin))
      .rejects.toMatchObject({ status: 400, code: 'INVALID_RELATIONSHIP' });
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  test('maps delete constraint errors as records in use', async () => {
    const client = createClient('DELETE FROM departments');
    pool.connect.mockResolvedValue(client);

    await expect(departmentService.deleteDepartment('department-id', admin))
      .rejects.toMatchObject({ status: 409, code: 'DEPARTMENT_IN_USE' });
    expect(client.release).toHaveBeenCalledTimes(1);
  });
});

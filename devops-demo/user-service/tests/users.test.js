const request = require('supertest');
const app = require('../src/index');

// Mock mongoose to avoid needing a real DB in CI
jest.mock('mongoose', () => ({
  connect: jest.fn().mockResolvedValue({}),
  connection: { readyState: 1 },
  Schema: jest.fn().mockImplementation(() => ({
    index: jest.fn().mockReturnThis(),
  })),
  model: jest.fn().mockReturnValue({
    find: jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockReturnValue({
          skip: jest.fn().mockResolvedValue([]),
        }),
      }),
    }),
    countDocuments: jest.fn().mockResolvedValue(0),
    findById: jest.fn().mockResolvedValue(null),
    findOne: jest.fn().mockResolvedValue(null),
    findByIdAndUpdate: jest.fn().mockResolvedValue(null),
    findByIdAndDelete: jest.fn().mockResolvedValue(null),
    prototype: { save: jest.fn().mockResolvedValue({}) },
  }),
}));

describe('User Service - Health', () => {
  it('GET /health returns 200 with ok status', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('user-service');
  });
});

describe('User Service - Root', () => {
  it('GET / returns service info', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.body.service).toBe('user-service');
  });
});

describe('User Service - API', () => {
  it('GET /api/users returns empty list', async () => {
    const res = await request(app).get('/api/users');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('users');
  });

  it('POST /api/users validates required fields', async () => {
    const res = await request(app).post('/api/users').send({});
    expect(res.statusCode).toBe(400);
  });

  it('POST /api/users validates email format', async () => {
    const res = await request(app).post('/api/users').send({ name: 'Test', email: 'not-an-email' });
    expect(res.statusCode).toBe(400);
  });

  it('GET /api/users/:id with invalid ID returns 400', async () => {
    const res = await request(app).get('/api/users/invalid-id');
    expect(res.statusCode).toBe(400);
  });
});

describe('User Service - Metrics', () => {
  it('GET /metrics returns prometheus format', async () => {
    const res = await request(app).get('/metrics');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('# HELP');
  });
});

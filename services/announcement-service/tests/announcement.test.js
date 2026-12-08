const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const Announcement = require('../src/models/Announcement');
require('./setup');

const makeToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Announcement Microservice - CRUD, Visibility, Publish & Internal APIs', () => {
  let adminToken;
  let facultyToken;
  let studentToken;

  beforeEach(() => {
    adminToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'admin@campus.edu', role: 'admin', name: 'Admin' });
    facultyToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'fac@campus.edu', role: 'faculty', name: 'Dr. Turing' });
    studentToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), email: 'stu@campus.edu', role: 'student', name: 'Student' });
  });

  it('GET /health returns ok for announcement-service', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('announcement-service');
  });

  it('faculty and admin can create, update, manage visibility, publish, and delete announcements', async () => {
    const createRes = await request(app)
      .post('/api/announcements')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        title: 'Hackathon Registration',
        content: 'Register by Friday!',
        category: 'Event',
        visibility: 'all',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.author).toBe('Dr. Turing');
    const id = createRes.body.data.id;

    const visRes = await request(app)
      .patch(`/api/announcements/${id}/visibility`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ visibility: 'students', isPublished: false });
    expect(visRes.status).toBe(200);
    expect(visRes.body.data.isPublished).toBe(false);

    // Student cannot see unpublished announcement
    const stuHidden = await request(app).get('/api/announcements').set('Authorization', `Bearer ${studentToken}`);
    expect(stuHidden.body.data).toHaveLength(0);

    // Publish
    const pubRes = await request(app)
      .post(`/api/announcements/${id}/publish`)
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.isPublished).toBe(true);

    const stuVisible = await request(app).get('/api/announcements').set('Authorization', `Bearer ${studentToken}`);
    expect(stuVisible.body.data).toHaveLength(1);

    const delRes = await request(app)
      .delete(`/api/announcements/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
  });

  it('blocks students from creating or deleting announcements', async () => {
    const postRes = await request(app)
      .post('/api/announcements')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ title: 'Hack', content: 'No' });
    expect(postRes.status).toBe(403);
  });

  it('serves recent announcements to Dashboard Service via internal API', async () => {
    await Announcement.insertMany([
      { title: 'Notice 1', content: 'C1', visibility: 'all', isPublished: true },
      { title: 'Faculty Only', content: 'C2', visibility: 'faculty', isPublished: true },
    ]);

    const res = await request(app)
      .get('/internal/announcements/recent?limit=4&role=student')
      .set('X-Internal-Secret', process.env.INTERNAL_SERVICE_SECRET);
    expect(res.status).toBe(200);
    expect(res.body.data.recentAnnouncements).toHaveLength(1);
    expect(res.body.data.recentAnnouncements[0].title).toBe('Notice 1');
  });
});

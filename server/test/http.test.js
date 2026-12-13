import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/index.js';

async function withServer(fn) {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /api/students returns pages of 20 students across 3 pages', async () => {
  await withServer(async (baseUrl) => {
    const p1 = await fetch(`${baseUrl}/api/students?page=1&fail=none`).then((r) => r.json());
    assert.equal(p1.students.length, 20);
    assert.equal(p1.total, 45);
    assert.equal(p1.hasMore, true);

    const p2 = await fetch(`${baseUrl}/api/students?page=2&fail=none`).then((r) => r.json());
    assert.equal(p2.students.length, 20);
    assert.equal(p2.hasMore, true);

    const p3 = await fetch(`${baseUrl}/api/students?page=3&fail=none`).then((r) => r.json());
    assert.equal(p3.students.length, 5);
    assert.equal(p3.hasMore, false);
  });
});

test('failure switch returns 503 when forced or toggled', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/overview?fail=always`);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.error, 'SERVICE_UNAVAILABLE');

    const toggle = await fetch(`${baseUrl}/api/debug/failure-mode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'high' }),
    }).then((r) => r.json());
    assert.equal(toggle.failureMode, 'high');
    assert.equal(toggle.effectiveFailureRate, 0.7);
  });
});

test('GET /api/students/:id returns detailed student data', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/students/stu-01?fail=none&fast=1`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.student.id, 'stu-01');
    assert.ok(body.student.details.classRank >= 1);
    assert.ok(body.student.details.itemMeta.q1);
  });
});

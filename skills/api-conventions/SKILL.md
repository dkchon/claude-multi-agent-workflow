---
name: api-conventions
description: Use when writing or changing Express routes, store helpers or supertest tests in a small Node API that keeps routes in routes/, data in db/store.js and tests in tests/. Gives the route shape, the 400/404 and { "error": "message" } error format, and the test pattern. Not for questions about the code, or for lint-only fixes.
---

# Express API conventions

Follow these rules when you add or change an endpoint or a test.

## Routes (`routes/<resource>.js`)
- One router file per resource, mounted in `server.js` under its base path.
- Put a `// METHOD /path — description` comment above each handler.
- Convert ids with `Number(req.params.id)`, since the store uses numeric ids.
- Use `return res...` on every branch of a handler.

## Data (`db/store.js`)
- Routes never hold state. Every read and write goes through a store function.
- A store function returns `undefined` or `false` when the record is missing, and the route turns that into a `404`.
- New data is seeded in `seed()`, so `store.reset()` restores a clean state for tests.

## Errors
- Bad input is `400`. A missing record is `404`.
- Every error body is exactly `{ "error": "message" }`, with a short sentence-case message such as `'User not found'`.
- Success codes: `200` for reads and updates, `201` for create, `204` with no body for delete.

## Tests (`tests/<resource>.test.js`)
```js
const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../server');
const store = require('../db/store');

test.beforeEach(() => store.reset());

test('PUT /users/:id returns 404 for a missing user', async () => {
  const res = await request(app).put('/users/999').send({ name: 'Nobody' });
  assert.equal(res.status, 404);
  assert.deepEqual(res.body, { error: 'User not found' });
});
```
- Name each test `'<METHOD> <path> <expected behaviour>'`.
- Cover the happy path and every `400` and `404` branch.
- Import `app` from `../server`; never start a server.

Finish with the project's lint and test scripts. Both must pass.

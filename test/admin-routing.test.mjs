import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import nunjucks from 'nunjucks';
import matter from 'gray-matter';

const template = matter(readFileSync(new URL('../src/admin/index.njk', import.meta.url), 'utf8')).content;
const html = nunjucks.renderString(template, {});

test('admin entry loads the same JavaScript and styles with or without a trailing slash', () => {
  const script = html.match(/<script[^>]+src="([^"]+admin\.js)"/)[1];
  const stylesheet = [...html.matchAll(/<link[^>]+href="([^"]+admin\.css)"/g)][0][1];
  for (const entry of ['https://www.playsteam.org/admin', 'https://www.playsteam.org/admin/']) {
    assert.equal(new URL(script, entry).pathname, '/admin/admin.js');
    assert.equal(new URL(stylesheet, entry).pathname, '/admin/admin.css');
  }
});

test('photo and preview roots are based on the module URL, including a project Pages prefix', () => {
  const source = readFileSync(new URL('../src/admin/admin.js', import.meta.url), 'utf8');
  assert.match(source, /new URL\('\.\.\/',import\.meta\.url\)/);
  for (const prefix of ['', '/playsteam_webstie']) {
    const moduleURL = `https://www.playsteam.org${prefix}/admin/admin.js`;
    const root = new URL('../', moduleURL);
    assert.equal(new URL('assets/uploads/photo.webp', root).pathname, `${prefix}/assets/uploads/photo.webp`);
  }
});

test('a script load failure cannot submit login credentials through a GET form', () => {
  assert.match(html, /<form method="post" id="login-form"/);
  assert.match(html, /id="login-button" disabled/);
});

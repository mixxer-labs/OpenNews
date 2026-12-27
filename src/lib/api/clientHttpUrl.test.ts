import assert from 'node:assert/strict';
import test from 'node:test';
import { isSafeClientHttpUrl, publicClientHttpUrl } from './clientHttpUrl.ts';

test('allows public HTTP and HTTPS URLs with standard ports and strips fragments', () => {
  assert.equal(isSafeClientHttpUrl('https://example.org/feed.xml'), true);
  assert.equal(isSafeClientHttpUrl('http://news.example.com:8080/rss'), true);
  assert.equal(isSafeClientHttpUrl('https://example.com:8443/feed'), true);
  assert.equal(isSafeClientHttpUrl('https://1.1.1.1/rss'), true);
  assert.equal(isSafeClientHttpUrl('https://8.8.8.8:443/feed'), true);
  assert.equal(isSafeClientHttpUrl('https://[2606:4700:4700::1111]/rss'), true);
  assert.equal(publicClientHttpUrl('https://example.org/rss#section'), 'https://example.org/rss');
  assert.equal(publicClientHttpUrl('https://1.1.1.1/rss#top'), 'https://1.1.1.1/rss');
});

test('blocks non-HTTP protocols, credentials, disallowed ports, and non-string input', () => {
  const blocked = [
    null,
    undefined,
    123,
    '',
    'not-a-url',
    'ftp://example.org/feed',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://user:pass@example.org/feed',
    'https://user@example.org/feed',
    'https://example.org:22/feed',
    'https://example.org:3000/feed',
    'https://example.org:6379/feed',
  ];
  for (const input of blocked) {
    assert.equal(isSafeClientHttpUrl(input), false, String(input));
  }
  assert.equal(publicClientHttpUrl('https://user:pass@example.org/feed'), null);
});

test('blocks localhost, internal hostnames, private/reserved IPv4 and non-global IPv6', () => {
  const blockedHosts = [
    'localhost',
    'sub.localhost',
    'router.local',
    'service.internal',
    'box.home.arpa',
    'host.localdomain',
    'singlelabel',
    'bad..example.org',
    '0.0.0.0',
    '0.10.20.30',
    '10.0.0.1',
    '10.255.255.254',
    '100.64.0.1',
    '100.127.255.254',
    '127.0.0.1',
    '127.1.2.3',
    '169.254.169.254',
    '172.16.0.1',
    '172.31.255.254',
    '192.0.0.1',
    '192.0.2.1',
    '192.168.0.1',
    '192.168.178.1',
    '198.18.0.1',
    '198.19.255.254',
    '198.51.100.1',
    '203.0.113.1',
    '224.0.0.1',
    '240.0.0.1',
    '255.255.255.255',
    '[::]',
    '[::1]',
    '[fe80::1]',
    '[fc00::1]',
    '[fd12:3456:789a::1]',
    '[ff02::1]',
    '[::ffff:127.0.0.1]',
    '[::ffff:192.168.1.1]',
    '[::ffff:1.1.1.1]',
    '[64:ff9b::192.0.2.1]',
  ];
  for (const host of blockedHosts) {
    assert.equal(publicClientHttpUrl(`https://${host}/rss`), null, host);
  }
});

test('allows edge-case public IPv4 near private boundaries', () => {
  const allowed = [
    '9.255.255.255',
    '11.0.0.1',
    '100.63.255.255',
    '100.128.0.1',
    '172.15.255.255',
    '172.32.0.1',
    '192.167.255.255',
    '192.169.0.1',
  ];
  for (const ip of allowed) {
    assert.equal(publicClientHttpUrl(`https://${ip}/rss`), `https://${ip}/rss`, ip);
  }
});

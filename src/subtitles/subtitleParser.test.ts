import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectRtlText,
  findActiveCues,
  parseSrt,
  parseSubtitleFile,
  parseSubtitleTimestamp,
  parseVtt,
  reorderQueue,
} from './subtitleParser';

test('parseSubtitleTimestamp parses SRT comma and VTT dot formats accurately', () => {
  assert.equal(parseSubtitleTimestamp('00:01:24,500'), 84.5);
  assert.equal(parseSubtitleTimestamp('01:02:03.250'), 3723.25);
  assert.equal(parseSubtitleTimestamp('04:12.000'), 252);
  assert.ok(Number.isNaN(parseSubtitleTimestamp('invalid')));
});

test('detectRtlText accurately identifies Persian and Arabic strings vs English', () => {
  assert.equal(detectRtlText('وقتی تاریکی گاتهام را فرا می‌گیرد، عدالت بیدار می‌شود!'), true);
  assert.equal(detectRtlText('مرحباً بكم في مشغل نوفا السينمائي 4K'), true);
  assert.equal(detectRtlText('When a sadistic killer leaves cryptic clues...'), false);
  assert.equal(detectRtlText('2022 • 4K HDR'), false);
});

test('parseSrt extracts multi-line cues, strips formatting tags, and marks RTL cues', () => {
  const sampleSrt = `\uFEFF1
00:00:01,000 --> 00:00:04,500
<i>Rain falls endlessly</i>
across Gotham’s skyline.

2
00:00:05,200 --> 00:00:09,000
{\\an8}وقتی تاریکی شهر را فرا می‌گیرد،
حقیقت در سایه‌ها پنهان می‌شود!
`;
  const cues = parseSrt(sampleSrt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startSec, 1);
  assert.equal(cues[0].endSec, 4.5);
  assert.equal(cues[0].text, 'Rain falls endlessly\nacross Gotham’s skyline.');
  assert.equal(cues[0].isRtl, false);

  assert.equal(cues[1].startSec, 5.2);
  assert.equal(cues[1].endSec, 9.0);
  assert.equal(cues[1].isRtl, true);
  assert.ok(cues[1].text.includes('وقتی تاریکی'));
});

test('parseVtt ignores headers/notes and parses cues cleanly via parseSubtitleFile', () => {
  const sampleVtt = `WEBVTT - NovaPlayer Demo

NOTE This comment must be skipped

00:00:02.000 --> 00:00:05.500 align:center
Welcome to NovaPlayer Cinema Mode.
`;
  const cues = parseSubtitleFile(sampleVtt, 'demo.vtt');
  assert.equal(cues.length, 1);
  assert.equal(cues[0].startSec, 2);
  assert.equal(cues[0].endSec, 5.5);
  assert.equal(cues[0].text, 'Welcome to NovaPlayer Cinema Mode.');
});

test('findActiveCues applies positive and negative subtitle delay accurately', () => {
  const cues = parseVtt(`WEBVTT

00:00:10.000 --> 00:00:14.000
Cue Alpha
`);
  // No delay: visible at 11.0s
  assert.equal(findActiveCues(cues, 11.0, 0).length, 1);
  // +2000ms delay (subtitles appear 2s later: 12s..16s): not visible at 11.0s, visible at 13.0s
  assert.equal(findActiveCues(cues, 11.0, 2000).length, 0);
  assert.equal(findActiveCues(cues, 13.0, 2000).length, 1);
  // -2000ms delay (subtitles appear 2s earlier: 8s..12s): visible at 9.0s
  assert.equal(findActiveCues(cues, 9.0, -2000).length, 1);
});

test('reorderQueue shifts items immutably and tracks active playing index', () => {
  const items = ['A', 'B', 'C', 'D'];
  // Move active item B (idx 1) to idx 3
  const movedActive = reorderQueue(items, 1, 3, 1);
  assert.deepEqual(movedActive.nextItems, ['A', 'C', 'D', 'B']);
  assert.equal(movedActive.nextActiveIndex, 3);

  // Move D (idx 3) above active item B (idx 1) -> active item shifts down to idx 2
  const movedAbove = reorderQueue(items, 3, 0, 1);
  assert.deepEqual(movedAbove.nextItems, ['D', 'A', 'B', 'C']);
  assert.equal(movedAbove.nextActiveIndex, 2);
});

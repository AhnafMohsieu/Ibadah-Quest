'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadMotionFactory() {
  const ctx = { window: {}, console };
  const code = fs.readFileSync(path.join(__dirname, '..', 'core', 'motion.js'), 'utf8');
  vm.runInNewContext(code, ctx, { filename: 'core/motion.js' });
  return ctx.window.createMotion;
}

function makeFakeNode(tag) {
  const attrs = {};
  const animations = [];
  const children = [];
  const node = {
    tagName: tag || 'span',
    className: '',
    textContent: '',
    style: {},
    attrs,
    children,
    animations,
    offsetWidth: 0,
    offsetLeft: 0,
    firstChild: null,
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return k in attrs ? attrs[k] : null; },
    appendChild(child) {
      children.push(child);
      if (!node.firstChild) node.firstChild = child;
      return child;
    },
    insertBefore(child) {
      children.unshift(child);
      node.firstChild = child;
      return child;
    },
    querySelector(sel) {
      if (sel === '.iq-bnav-indicator') return children.find(c => c.className === 'iq-bnav-indicator') || null;
      if (sel === 'polyline, path') return children[0] || null;
      return null;
    },
    animate(keyframes, opts) {
      animations.push({ keyframes, opts });
      return { finished: Promise.resolve() };
    }
  };
  return node;
}

function makeFakeDoc() {
  return {
    createElement: (tag) => makeFakeNode(tag),
    createDocumentFragment: () => makeFakeNode('#fragment')
  };
}

test('IQMotion.rollNumber animates only changed digits and supports Bangla/Arabic numerals', () => {
  const createMotion = loadMotionFactory();
  const doc = makeFakeDoc();
  const motion = createMotion({ document: doc, prefersReducedMotion: () => false });
  const el = makeFakeNode('span');

  // First paint sets text directly without animation
  motion.rollNumber(el, '09:18:30');
  assert.equal(el.textContent, '09:18:30');

  // Second tick (countdown down): only last two digits change
  motion.rollNumber(el, '09:18:29');
  const track = el.children[0].children[0];
  assert.equal(track.className, 'iq-nf-track');
  const animatedDigits = track.children.filter(c => c.animations.length > 0);
  assert.equal(animatedDigits.length, 2);
  assert.equal(animatedDigits[0].textContent, '2');
  assert.equal(animatedDigits[1].textContent, '9');
  assert.match(animatedDigits[0].animations[0].keyframes[0].transform, /translateY\(-58%\)/);

  // Bangla numerals roll upward on increase
  const bnEl = makeFakeNode('span');
  motion.rollNumber(bnEl, '১২০ XP');
  motion.rollNumber(bnEl, '১২৫ XP');
  const bnTrack = bnEl.children[0].children[0];
  const bnAnimated = bnTrack.children.filter(c => c.animations.length > 0);
  assert.equal(bnAnimated.length, 1);
  assert.equal(bnAnimated[0].textContent, '৫');
  assert.match(bnAnimated[0].animations[0].keyframes[0].transform, /translateY\(58%\)/);
});

test('IQMotion respects prefers-reduced-motion across all animations', () => {
  const createMotion = loadMotionFactory();
  const doc = makeFakeDoc();
  const motion = createMotion({ document: doc, prefersReducedMotion: () => true });
  const el = makeFakeNode('div');

  motion.rollNumber(el, '10 XP');
  motion.rollNumber(el, '25 XP');
  assert.equal(el.textContent, '25 XP');
  assert.equal(el.animations.length, 0);
  assert.equal(motion.springTap(el), null);
  assert.equal(motion.springPop(el), null);
  assert.equal(motion.animateSheet(el), null);
});

test('IQMotion.springTap, springPop, animateSheet, and drawCheck dispatch WAAPI animations', () => {
  const createMotion = loadMotionFactory();
  const doc = makeFakeDoc();
  const motion = createMotion({ document: doc, prefersReducedMotion: () => false });

  const btn = makeFakeNode('button');
  assert.ok(motion.springTap(btn));
  assert.equal(btn.animations.length, 1);

  const card = makeFakeNode('div');
  assert.ok(motion.springPop(card));
  assert.equal(card.animations.length, 1);

  const sheet = makeFakeNode('div');
  assert.ok(motion.animateSheet(sheet));
  assert.equal(sheet.animations.length, 1);

  const svg = makeFakeNode('svg');
  const pathNode = makeFakeNode('polyline');
  pathNode.getTotalLength = () => 30;
  svg.appendChild(pathNode);
  assert.ok(motion.drawCheck(svg));
  assert.equal(pathNode.animations.length, 1);
  assert.equal(pathNode.animations[0].keyframes[0].strokeDashoffset, 30);
  assert.equal(pathNode.animations[0].keyframes[1].strokeDashoffset, 0);
});

test('IQMotion.syncNavIndicator creates and slides active pill without transition on first paint', () => {
  const createMotion = loadMotionFactory();
  const doc = makeFakeDoc();
  const motion = createMotion({ document: doc, prefersReducedMotion: () => false });

  const nav = makeFakeNode('nav');
  const tab1 = makeFakeNode('button');
  tab1.offsetLeft = 10; tab1.offsetWidth = 72;
  const tab2 = makeFakeNode('button');
  tab2.offsetLeft = 90; tab2.offsetWidth = 76;

  assert.equal(motion.syncNavIndicator(nav, tab1), true);
  const pill = nav.querySelector('.iq-bnav-indicator');
  assert.ok(pill);
  assert.equal(pill.style.transition, 'none');
  assert.equal(pill.style.transform, 'translateX(10px)');
  assert.equal(pill.style.width, '72px');

  assert.equal(motion.syncNavIndicator(nav, tab2), true);
  assert.match(pill.style.transition, /transform 260ms/);
  assert.equal(pill.style.transform, 'translateX(90px)');
  assert.equal(pill.style.width, '76px');
});

test('IQMotion.animateRing updates stroke-dashoffset and animates delta', () => {
  const createMotion = loadMotionFactory();
  const motion = createMotion({ document: makeFakeDoc(), prefersReducedMotion: () => false });
  const circle = makeFakeNode('circle');
  circle.setAttribute('r', '41');

  motion.animateRing(circle, 20, 41);
  const off20 = parseFloat(circle.getAttribute('stroke-dashoffset'));
  assert.equal(circle.animations.length, 0);

  motion.animateRing(circle, 60, 41);
  const off60 = parseFloat(circle.getAttribute('stroke-dashoffset'));
  assert.ok(off60 < off20);
  assert.equal(circle.animations.length, 1);
});

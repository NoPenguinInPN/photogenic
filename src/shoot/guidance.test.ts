// Cases ported from PhotoGENicImport web/v2/coach.test.js and backend/test_server.py.
import { describe, expect, it } from 'vitest';
import { ValidationError } from '../lib/json';
import { formatDistance, lookVerdict, moveAmount, readGuidance, sceneFacts, subjectTip, TITLES } from './guidance';

const reply = (extra: Record<string, unknown> = {}) => ({ direction: 'lower', reason: 'More sky behind the car.', ...extra });

describe('readGuidance', () => {
  it('reads scene estimates and keeps only valid ones', () => {
    const g = readGuidance(reply({
      move: { distance_m: 0.3 },
      scene: { subject_distance_m: 3.3, camera_height: 'chest', camera_pitch_deg: -5,
        light: [{ source: 'sun', from: 'back_left', role: 'key' }, { source: 'laser', from: 'left' }, { source: 'window', from: 'right', role: 'fill' }] },
    }));
    expect(g.distance).toBe(0.3);
    expect(g.angle).toBeNull();
    expect(g.scene.lights).toEqual([{ source: 'sun', from: 'back_left', role: 'key' }, { source: 'window', from: 'right', role: 'fill' }]);
    expect(sceneFacts(g).map((f) => f.text)).toEqual([
      'Sun behind the subject, on your left', 'Window light from your right (fill)', 'Subject ≈ 3.5 m away', 'Camera at chest height, tilted ≈ 5° down',
    ]);
  });

  it('accepts a two-field reply with no estimates', () => {
    const g = readGuidance(reply());
    expect(g.reason).toBe('More sky behind the car.');
    expect(moveAmount(g)).toBeNull();
    expect(sceneFacts(g)).toEqual([]);
    expect(subjectTip(g)).toBeNull();
  });

  it('never gives hold a distance, and gives tilts an angle', () => {
    expect(readGuidance({ direction: 'hold', reason: 'Keep it.', move: { distance_m: 1 } }).distance).toBeNull();
    expect(moveAmount(readGuidance({ direction: 'tilt_up', reason: 'Show the trees.', move: { angle_deg: 10 } }))).toBe('≈ 10°');
    expect(readGuidance({ direction: 'left', reason: 'x', move: { angle_deg: 10 } }).angle).toBeNull();
  });

  it('drops out-of-range estimates but keeps the instruction', () => {
    const g = readGuidance(reply({ move: { distance_m: 50 }, scene: { subject_distance_m: -1, camera_height: 'roof', camera_pitch_deg: 120, light: 'sun' } }));
    expect(g.direction).toBe('lower');
    expect(g.distance).toBeNull();
    expect(g.scene).toEqual({ subjectDistance: null, cameraHeight: null, cameraPitch: null, lights: [] });
  });

  it('keeps at most two lights', () => {
    const light = { source: 'lamp', from: 'left' };
    expect(readGuidance(reply({ scene: { light: [light, light, light] } })).scene.lights).toHaveLength(2);
  });

  it('rejects unknown directions and missing or long reasons', () => {
    for (const bad of [{ direction: 'spin', reason: 'Try.' }, { direction: 'left', reason: 'x'.repeat(141) }, { direction: 'left', reason: ' ' }, { reason: 'Try.' }, { direction: [], reason: 'Try.' }, 'left', null]) {
      expect(() => readGuidance(bad)).toThrow(ValidationError);
    }
  });

  it('counts characters, not UTF-16 units, for the reason limit', () => {
    expect(readGuidance({ direction: 'hold', reason: '📷'.repeat(140) }).reason).toHaveLength(280);
  });
});

describe('subject tips', () => {
  it('prefers the coach’s words, with a plain description as backup', () => {
    const both = readGuidance(reply({ subject: { face: 'chin_down', step: 'closer', say: 'Lower your chin and step toward me.' } }));
    expect(subjectTip(both)).toEqual({ say: 'Lower your chin and step toward me.', described: 'Ask them to lower their chin a little and step toward you.' });
    const describedOnly = readGuidance(reply({ subject: { face: 'turn_left', step: 'upstairs', say: 'x'.repeat(101) } }));
    expect(subjectTip(describedOnly)).toEqual({ say: null, described: 'Ask them to turn their head to your left.' });
  });
});

describe('formatting', () => {
  it('reads distances as approximate', () => {
    expect(formatDistance(0.32)).toBe('≈ 30 cm');
    expect(formatDistance(1.26)).toBe('≈ 1.5 m');
    expect(formatDistance(14.2)).toBe('≈ 14 m');
  });

  it('has a title for every direction', () => {
    expect(TITLES.left).toBe('Move a little left.');
    expect(TITLES.hold).toBe('Keep this angle.');
  });
});

describe('look checks', () => {
  const themes = [{ id: 'a', name: 'Warm light' }, { id: 'b', name: 'Leading lines' }, { id: 'c', name: 'Color pop' }];
  const withChecks = (checks: unknown, direction = 'left') => readGuidance({ direction, reason: 'Try this.', checks });

  it('reads focus, exposure and per-theme showing, dropping anything invalid', () => {
    const g = withChecks({ focus: 'ok', exposure: 'dark', themes: [{ id: 'a', showing: true }, { id: 'b', showing: null }, { id: 'c', showing: 'yes' }, { showing: true }, { id: 'a', showing: false }] });
    expect(g.checks).toEqual({ focus: 'ok', exposure: 'dark', themes: [{ id: 'a', showing: true }, { id: 'b', showing: null }] });
    expect(withChecks({ focus: 'blurry', exposure: 'ok', themes: [] }).checks?.focus).toBeNull();
    expect(withChecks('nope').checks).toBeNull();
    expect(readGuidance({ direction: 'left', reason: 'x' }).checks).toBeNull();
  });

  it('has the look when basics fit the style and about two thirds of the themes show', () => {
    const v = lookVerdict(withChecks({ focus: 'ok', exposure: 'ok', themes: [{ id: 'a', showing: true }, { id: 'b', showing: true }, { id: 'c', showing: false }] }), themes);
    expect(v).toEqual({ hasLook: true, note: null, items: [{ id: 'a', name: 'Warm light', showing: true }, { id: 'b', name: 'Leading lines', showing: true }, { id: 'c', name: 'Color pop', showing: false }] });
  });

  it('suggests pushing further when fewer themes show', () => {
    const v = lookVerdict(withChecks({ focus: 'ok', exposure: 'ok', themes: [{ id: 'a', showing: true }, { id: 'b', showing: false }, { id: 'c', showing: false }] }), themes);
    expect(v?.hasLook).toBe(false);
  });

  it('asks rather than judges when basics look off, and does not call it the look', () => {
    const v = lookVerdict(withChecks({ focus: 'soft', exposure: 'bright', themes: [{ id: 'a', showing: true }] }), themes);
    expect(v).toMatchObject({ hasLook: false, note: 'Softer than usual. On purpose?' });
    expect(lookVerdict(withChecks({ focus: 'ok', exposure: 'dark', themes: [] }), themes)?.note).toBe('Darker than usual. On purpose?');
  });

  it('leaves out themes the shot cannot show and themes that are switched off', () => {
    const v = lookVerdict(withChecks({ focus: 'ok', exposure: 'ok', themes: [{ id: 'a', showing: true }, { id: 'c', showing: null }, { id: 'z', showing: false }] }), themes);
    expect(v).toMatchObject({ hasLook: true, items: [{ id: 'a', name: 'Warm light', showing: true }] });
  });

  it('counts a hold with good basics as having the look when no theme can be judged', () => {
    expect(lookVerdict(withChecks({ focus: 'ok', exposure: 'ok', themes: [{ id: 'a', showing: null }] }, 'hold'), themes)?.hasLook).toBe(true);
  });

  it('does not let a hold stand in for themes that are clearly missing', () => {
    expect(lookVerdict(withChecks({ focus: 'ok', exposure: 'ok', themes: [{ id: 'a', showing: false }] }, 'hold'), themes)?.hasLook).toBe(false);
    expect(lookVerdict(withChecks({ focus: 'ok', exposure: 'ok', themes: [] }, 'left'), themes)?.hasLook).toBe(false);
  });

  it('gives no verdict without usable checks', () => {
    expect(lookVerdict(readGuidance({ direction: 'left', reason: 'x' }), themes)).toBeNull();
    expect(lookVerdict(withChecks({ focus: 'ok', themes: [] }), themes)).toBeNull();
  });
});

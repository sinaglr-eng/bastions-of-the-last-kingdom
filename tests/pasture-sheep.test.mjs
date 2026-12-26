import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Object3D} from 'three';
import {pastureSheep} from '../game/render/pasture-sheep.js';

function pastureFixture() {
  const glb = readFileSync(new URL('../public/assets/scenery/royal-keep.glb', import.meta.url));
  const scene = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  const sheep = [];
  let pen;
  for (const data of scene.nodes) {
    if (!data.extras?.pastureSheep && !data.extras?.pastureLimits) continue;
    const node = new Object3D();
    node.position.fromArray(data.translation);
    if (data.rotation) node.quaternion.fromArray(data.rotation);
    if (data.scale) node.scale.fromArray(data.scale);
    node.userData = data.extras;
    if (data.extras.pastureLimits) {
      pen = node;
    } else {
      const mesh = scene.meshes[data.mesh];
      assert.equal(mesh.primitives[0].targets.length, 2);
      assert.deepEqual(mesh.extras.targetNames, ['Stride', 'Graze']);
      node.morphTargetDictionary = {Stride: 0, Graze: 1};
      node.morphTargetInfluences = [0, 0];
      sheep.push(node);
    }
  }
  assert.equal(sheep.length, 6);
  return {pen, sheep};
}

function walk(seed) {
  const {pen, sheep} = pastureFixture();
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const update = pastureSheep(sheep, pen, next);
  const [left, right, near, far] = pen.userData.pastureLimits;
  const stats = sheep.map(node => ({previous: node.position.clone(), travel: 0, stride: 0, graze: 0}));
  let independentlyResting = false;
  for (let frame = 0; frame < 3600; frame++) {
    update(1 / 20);
    let walking = 0;
    sheep.forEach((node, i) => {
      const {x, z} = node.position, state = stats[i];
      const step = Math.hypot(x - state.previous.x, z - state.previous.z);
      assert.ok(step < .041);
      assert.ok(x >= pen.position.x + left && x <= pen.position.x + right);
      assert.ok(z >= pen.position.z + near && z <= pen.position.z + far);
      for (const other of sheep.slice(0, i)) {
        assert.ok(Math.hypot(x - other.position.x, z - other.position.z) > .16 * (node.scale.x + other.scale.x));
      }
      if (step > .001) walking++;
      state.travel += step;
      state.stride = Math.max(state.stride, Math.abs(node.morphTargetInfluences[0]));
      state.graze = Math.max(state.graze, node.morphTargetInfluences[1]);
      state.previous.copy(node.position);
    });
    independentlyResting ||= walking > 0 && walking < sheep.length;
  }
  assert.ok(independentlyResting);
  for (const s of stats) assert.ok(s.travel > 2 && s.stride > .5 && s.graze > .65, JSON.stringify(s));
  const poses = () => sheep.map(n => [n.position.x, n.position.y, n.position.z, ...n.quaternion, ...n.morphTargetInfluences]);
  const end = poses();
  update(0);
  assert.deepEqual(poses(), end);
  return end;
}

test('all six Human farm sheep roam, graze and avoid the fence on independent random paths', () => {
  assert.notDeepEqual(walk(62), walk(14364));
});

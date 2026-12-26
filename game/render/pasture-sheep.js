// The pasture runs on ambient time. Only the renderer draws these random numbers.
export function pastureSheep(nodes, pen, random = Math.random) {
  if (!pen || !nodes.length) return () => {};
  const [left, right, near, far] = pen.userData.pastureLimits;
  const minX = pen.position.x + left, maxX = pen.position.x + right;
  const minZ = pen.position.z + near, maxZ = pen.position.z + far;
  const between = (lo, hi) => lo + random() * (hi - lo);
  const flock = nodes.map(node => {
    const poses = [];
    node.traverse(mesh => {
      const keys = mesh.morphTargetDictionary;
      if (keys?.Stride !== undefined && keys.Graze !== undefined) {
        poses.push({weights: mesh.morphTargetInfluences, stride: keys.Stride, graze: keys.Graze});
      }
    });
    return {
      node, poses, size: node.scale.x, floor: node.position.y,
      heading: 2 * Math.atan2(node.quaternion.y, node.quaternion.w),
      pause: between(.05, 2.8), grazing: random() < .7, head: 0,
      phase: between(0, Math.PI * 2), speed: 0, targetX: 0, targetZ: 0, walking: false, retreat: 0
    };
  });

  // Two overlapping discs enclose the fleece and muzzle. Check turning as well
  // as stepping so close neighbours can stand side by side without intersecting.
  function clear(sheep, x, z, heading) {
    for (const other of flock) {
      if (other === sheep) continue;
      const p = other.node.position;
      if (Math.hypot(x - p.x, z - p.z) > .40 * (sheep.size + other.size)) continue;
      const gap = .207 * (sheep.size + other.size);
      for (const end of [-1, 1]) {
        const offset = end * .16 * sheep.size;
        const dx = x - p.x + Math.cos(heading) * offset;
        const dz = z - p.z - Math.sin(heading) * offset;
        for (const tip of [-1, 1]) {
          const reach = tip * .16 * other.size;
          if (Math.hypot(dx - Math.cos(other.heading) * reach, dz + Math.sin(other.heading) * reach) < gap) return false;
        }
      }
    }
    return true;
  }

  function rest(sheep, blocked) {
    sheep.walking = false;
    sheep.grazing = random() < (blocked ? .28 : .78);
    sheep.pause = blocked ? between(.16, .83) : between(.42, sheep.grazing ? 5.3 : 2);
  }

  function chooseDestination(sheep) {
    const p = sheep.node.position;
    for (let attempt = 0; attempt < 12; attempt++) {
      const x = between(minX, maxX), z = between(minZ, maxZ);
      if (Math.hypot(x - p.x, z - p.z) < .14) continue;
      if (!clear(sheep, x, z, Math.atan2(p.z - z, x - p.x))) continue;
      sheep.targetX = x;
      sheep.targetZ = z;
      sheep.speed = between(.22, sheep.size < .8 ? .80 : .53);
      sheep.walking = true;
      sheep.grazing = false;
      return;
    }
    rest(sheep, true);
  }

  function makeRoom(sheep, dt) {
    // Take a few short steps away before turning in a crowded corner.
    const p = sheep.node.position, step = Math.min(sheep.retreat, dt * .20);
    const x = p.x + step * Math.cos(sheep.escape), z = p.z - step * Math.sin(sheep.escape);
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ && clear(sheep, x, z, sheep.heading)) {
      p.x = x; p.z = z;
      sheep.retreat -= step;
      return step;
    }
    sheep.retreat = 0;
    return 0;
  }

  return dt => {
    if (dt <= 0) return;
    for (const sheep of flock) {
      const p = sheep.node.position;
      let step = 0;
      if (sheep.retreat > 0) {
        step = makeRoom(sheep, dt);
      } else if (!sheep.walking) {
        sheep.pause -= dt;
        if (sheep.pause <= 0) chooseDestination(sheep);
      }
      if (sheep.walking) {
        const dx = sheep.targetX - p.x, dz = sheep.targetZ - p.z;
        const distance = Math.hypot(dx, dz);
        const turn = Math.atan2(-dz, dx) - sheep.heading;
        const error = Math.atan2(Math.sin(turn), Math.cos(turn));
        const heading = sheep.heading + Math.max(-3 * dt, Math.min(3 * dt, error));
        if (distance < .035) {
          rest(sheep, false);
        } else {
          const travel = Math.min(distance, dt * sheep.speed) * Math.max(0, Math.cos(error));
          // Take the step toward the destination inside the inset rectangle.
          const x = p.x + dx / distance * travel, z = p.z + dz / distance * travel;
          if (clear(sheep, x, z, heading)) {
            step = travel;
            p.x = x; p.z = z;
            sheep.heading = heading;
            sheep.node.rotation.set(0, heading, 0);
          } else {
            rest(sheep, true);
            sheep.escape = sheep.heading + (random() < .75 ? Math.PI : 0) + between(-.64, .64);
            sheep.retreat = between(.09, .24);
          }
        }
      }
      sheep.phase += step > 0 ? step * 18 / sheep.size : dt * 1.8;
      const grazing = sheep.grazing ? .88 + .10 * Math.sin(sheep.phase) : 0;
      sheep.head += (grazing - sheep.head) * (1 - Math.exp(-5 * dt));
      const stride = step > 0 ? Math.sin(sheep.phase) * Math.min(1, step / (.2 * dt)) : 0;
      p.y = sheep.floor + .012 * Math.abs(stride) * sheep.size;
      for (const pose of sheep.poses) {
        pose.weights[pose.stride] = stride;
        pose.weights[pose.graze] = sheep.head;
      }
    }
  };
}

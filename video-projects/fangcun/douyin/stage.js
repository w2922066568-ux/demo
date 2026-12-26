import {
  Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry,
} from 'three';

export function makeOrb(color) {
  const orb = new Group();
  const core = new Mesh(
    new SphereGeometry(0.65, 32, 20),
    new MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.15 }),
  );
  const orbit = new Mesh(
    new TorusGeometry(0.80, 0.027, 8, 64),
    new MeshBasicMaterial({ color, transparent: true, opacity: 0.62 }),
  );
  orbit.rotation.x = 0.65;
  orbit.rotation.y = -0.35;
  orb.add(core, orbit);
  orb.position.z = 0.44;
  return orb;
}

export function makeRing(radius, thickness, color, opacity = 1) {
  return new Mesh(
    new TorusGeometry(radius, thickness, 8, 72),
    new MeshBasicMaterial({ color, transparent: opacity < 1, opacity }),
  );
}

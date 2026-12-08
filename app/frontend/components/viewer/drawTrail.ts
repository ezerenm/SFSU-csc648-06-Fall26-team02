// M5 pilot readout: the robot phone's saved samples as dots joined by a thin line.

import * as THREE from 'three';
import type { Xz } from '@/lib/spatial/liveRoute';
import { TRAIL_COLOR } from '@/lib/spatial/robotTrail';

/** Dots and a line on the floor for each saved sample, or null when there is nothing to draw. */
export function buildTrail(points: readonly Xz[], floorY = 0, color = TRAIL_COLOR): THREE.Group | null {
    if (points.length === 0) return null;

    const y = floorY + 0.15;
    // just above the route tubes (floor + 0.1), so the trail is never hidden by them

    const vectors = points.map((point) => new THREE.Vector3(point.x_m, y, point.z_m));
    const group = new THREE.Group();

    const dots = new THREE.Points(
        new THREE.BufferGeometry().setFromPoints(vectors),
        new THREE.PointsMaterial({ color, size: 0.1, sizeAttenuation: true, depthTest: false, transparent: true }),
    );
    dots.renderOrder = 11;
    group.add(dots);
    // depthTest false = visible through desks in the scan, like the routes

    if (vectors.length >= 2) {
        const line = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(vectors),
            new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.7 }),
        );
        line.renderOrder = 11;
        group.add(line);
    }

    return group;
}

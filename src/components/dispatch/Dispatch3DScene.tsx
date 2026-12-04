'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { DispatchJobStatus } from '@/lib/config/dispatchConfig';

interface Dispatch3DSceneProps {
  mode?: 'route' | 'globe';
  status?: DispatchJobStatus;
  originLabel?: string;
  destinationLabel?: string;
  zoneTier?: string;
  riderOnline?: boolean;
  className?: string;
  interactive?: boolean;
}

/**
 * Real-Time Interactive Three.js WebGL 3D Logistics Stage
 * - mode="route": Isometric obsidian 3D city skyline, pulsing Pickup (Gold) & Drop-off (Emerald) beacons,
 *   luminous 3D Bezier flight arc, sculpted rotating 3D luxury parcel & gliding courier craft with light trail.
 * - mode="globe": Sculpted obsidian geodesic dispatch globe with orbiting golden couriers, city hub beacons,
 *   and a floating rotating 3D luxury parcel cube.
 * Supports smooth mouse & touch drag orbit on both Desktop and Mobile!
 */
export default function Dispatch3DScene({
  mode = 'route',
  status = 'in_transit',
  originLabel = 'Ijebu-Ode Hub',
  destinationLabel = 'Destination',
  zoneTier = 'Same-City',
  riderOnline = true,
  className = '',
  interactive = true,
}: Dispatch3DSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef<DispatchJobStatus>(status);
  const onlineRef = useRef<boolean>(riderOnline);
  const [webglFailed, setWebglFailed] = useState(false);

  statusRef.current = status;
  onlineRef.current = riderOnline;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 220);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    if (mode === 'globe') {
      camera.position.set(0, 0.9, 6.2);
    } else {
      camera.position.set(0, 5.2, 7.2);
    }
    camera.lookAt(0, 0, 0);

    // Luxury Obsidian + Champagne Gold Studio Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
    scene.add(ambientLight);

    const goldKeyLight = new THREE.PointLight(0xe6c367, 4.2, 24);
    goldKeyLight.position.set(-4.5, 6.5, 4.5);
    scene.add(goldKeyLight);

    const emeraldRimLight = new THREE.PointLight(0x10b981, 3.0, 22);
    emeraldRimLight.position.set(5.0, 4.0, -3.5);
    scene.add(emeraldRimLight);

    const topFillLight = new THREE.DirectionalLight(0xfff6dc, 1.0);
    topFillLight.position.set(2, 8, 5);
    scene.add(topFillLight);

    // Master Orbit Group (supports smooth pointer/touch drag)
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Helper: Build a sculpted 3D Luxury ÌRÍSÍ Parcel Box with Champagne Gold Ribbon
    const createLuxuryParcel = (scale = 1) => {
      const boxGroup = new THREE.Group();
      const boxGeo = new THREE.BoxGeometry(0.62 * scale, 0.46 * scale, 0.62 * scale);
      const boxMat = new THREE.MeshStandardMaterial({
        color: 0x16161b,
        metalness: 0.55,
        roughness: 0.28,
      });
      const cube = new THREE.Mesh(boxGeo, boxMat);
      boxGroup.add(cube);

      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xe6c367,
        metalness: 0.88,
        roughness: 0.18,
        emissive: 0x7c5c16,
        emissiveIntensity: 0.45,
      });

      const ribbonX = new THREE.Mesh(
        new THREE.BoxGeometry(0.65 * scale, 0.48 * scale, 0.11 * scale),
        goldMat
      );
      const ribbonZ = new THREE.Mesh(
        new THREE.BoxGeometry(0.11 * scale, 0.48 * scale, 0.65 * scale),
        goldMat
      );
      const topSeal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.12 * scale, 0),
        goldMat
      );
      topSeal.position.y = 0.29 * scale;
      boxGroup.add(ribbonX, ribbonZ, topSeal);

      return boxGroup;
    };

    // Scene elements tracked for animation loop
    const animables: {
      parcel?: THREE.Group;
      courierOrb?: THREE.Group;
      curve?: THREE.QuadraticBezierCurve3;
      originHalo1?: THREE.Mesh;
      originHalo2?: THREE.Mesh;
      destHalo1?: THREE.Mesh;
      destHalo2?: THREE.Mesh;
      globeMesh?: THREE.Mesh;
      globeWire?: THREE.Mesh;
      orbitRing1?: THREE.Group;
      orbitRing2?: THREE.Group;
      trailPoints?: THREE.Points;
      trailPositions?: Float32Array;
      victoryParticles?: THREE.Points;
      ambientStars?: THREE.Points;
    } = {};

    // Subtle Gold Dust Ambient Particles
    const starCount = 90;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 14;
      starPos[i * 3 + 1] = Math.random() * 6 - 1.5;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe6c367,
      size: 0.055,
      transparent: true,
      opacity: 0.55,
    });
    const ambientStars = new THREE.Points(starGeo, starMat);
    scene.add(ambientStars);
    animables.ambientStars = ambientStars;

    if (mode === 'globe') {
      // === MODE B: LUXURY GEODESIC DISPATCH GLOBE + FLOATING PARCEL ===
      const coreGeo = new THREE.IcosahedronGeometry(1.75, 2);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x101015,
        metalness: 0.65,
        roughness: 0.35,
        flatShading: true,
      });
      const globeMesh = new THREE.Mesh(coreGeo, coreMat);
      rootGroup.add(globeMesh);
      animables.globeMesh = globeMesh;

      const wireGeo = new THREE.IcosahedronGeometry(1.81, 2);
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0xe6c367,
        wireframe: true,
        transparent: true,
        opacity: 0.24,
      });
      const globeWire = new THREE.Mesh(wireGeo, wireMat);
      rootGroup.add(globeWire);
      animables.globeWire = globeWire;

      // Glowing Equatorial & Tilted Dispatch Orbit Rings
      const createOrbitSystem = (radius: number, tiltX: number, tiltZ: number, color: number) => {
        const orbitGrp = new THREE.Group();
        orbitGrp.rotation.set(tiltX, 0, tiltZ);

        const torus = new THREE.Mesh(
          new THREE.TorusGeometry(radius, 0.016, 12, 96),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 })
        );
        torus.rotation.x = Math.PI / 2;
        orbitGrp.add(torus);

        // Glowing Courier Satellite Node
        const sat = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 16, 16),
          new THREE.MeshBasicMaterial({ color })
        );
        sat.position.set(radius, 0, 0);
        orbitGrp.add(sat);

        const satGlow = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 16, 16),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28 })
        );
        satGlow.position.set(radius, 0, 0);
        orbitGrp.add(satGlow);

        return orbitGrp;
      };

      const ring1 = createOrbitSystem(2.35, 0.38, 0.22, 0xe6c367);
      const ring2 = createOrbitSystem(2.65, -0.52, -0.35, 0x10b981);
      rootGroup.add(ring1, ring2);
      animables.orbitRing1 = ring1;
      animables.orbitRing2 = ring2;

      // Surface Hub Beacons (Ijebu-Ode, Lagos, Ogun, Interstate Hubs)
      const hubCoords: Array<[number, number, number]> = [
        [0.45, 0.72, 1.55],
        [-0.85, 0.5, 1.45],
        [1.25, -0.35, 1.15],
        [-0.4, -0.95, 1.42],
        [0.95, 0.85, -1.25],
        [-1.2, 0.35, -1.2],
      ];
      hubCoords.forEach(([x, y, z], idx) => {
        const vec = new THREE.Vector3(x, y, z).normalize().multiplyScalar(1.82);
        const pin = new THREE.Mesh(
          new THREE.SphereGeometry(idx === 0 ? 0.085 : 0.055, 12, 12),
          new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x10b981 : 0xe6c367 })
        );
        pin.position.copy(vec);
        globeMesh.add(pin);
      });

      // Floating 3D Luxury Parcel orbiting in front
      const parcel = createLuxuryParcel(0.85);
      parcel.position.set(2.1, 0.55, 1.25);
      rootGroup.add(parcel);
      animables.parcel = parcel;
    } else {
      // === MODE A: 3D ISOMETRIC CITY ROUTE COMMAND STAGE ===
      // 1. Sleek Obsidian Base Platform & Gold Grid
      const basePlate = new THREE.Mesh(
        new THREE.CylinderGeometry(4.8, 5.1, 0.22, 48),
        new THREE.MeshStandardMaterial({
          color: 0x0b0b0f,
          metalness: 0.72,
          roughness: 0.35,
        })
      );
      basePlate.position.y = -0.15;
      rootGroup.add(basePlate);

      const rimRing = new THREE.Mesh(
        new THREE.TorusGeometry(4.85, 0.025, 12, 96),
        new THREE.MeshBasicMaterial({ color: 0xe6c367, transparent: true, opacity: 0.35 })
      );
      rimRing.rotation.x = Math.PI / 2;
      rimRing.position.y = -0.02;
      rootGroup.add(rimRing);

      const gridHelper = new THREE.GridHelper(7.4, 14, 0x3f3520, 0x1e1e26);
      gridHelper.position.y = -0.02;
      rootGroup.add(gridHelper);

      // 2. Sculpted Isometric 3D Architectural City Blocks (Clean architectural maquette vibe)
      const buildingMat = new THREE.MeshStandardMaterial({
        color: 0x16161d,
        metalness: 0.5,
        roughness: 0.42,
      });
      const buildingAccentMat = new THREE.MeshBasicMaterial({
        color: 0xe6c367,
        transparent: true,
        opacity: 0.32,
      });

      const cityLayout: Array<[number, number, number, number, number]> = [
        [-3.1, -1.6, 0.52, 0.9, 0.52],
        [-2.3, -2.1, 0.45, 0.65, 0.45],
        [-1.3, -1.9, 0.6, 1.15, 0.5],
        [-0.2, -2.3, 0.48, 0.85, 0.48],
        [0.9, -2.0, 0.58, 1.35, 0.55],
        [2.1, -1.8, 0.5, 0.95, 0.5],
        [3.1, -1.3, 0.46, 0.75, 0.46],
        [-3.0, 1.7, 0.48, 0.7, 0.48],
        [-1.7, 2.0, 0.56, 1.05, 0.52],
        [-0.4, 1.9, 0.44, 0.62, 0.44],
        [0.8, 2.1, 0.6, 1.25, 0.55],
        [2.0, 1.85, 0.5, 0.88, 0.5],
        [3.1, 1.4, 0.44, 0.65, 0.44],
        [-0.8, 0.25, 0.42, 0.55, 0.42],
        [0.65, -0.35, 0.46, 0.72, 0.46],
      ];

      cityLayout.forEach(([x, z, w, h, d], idx) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), buildingMat);
        mesh.position.set(x, h / 2 - 0.02, z);
        rootGroup.add(mesh);

        if (idx % 3 === 0) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.03, d + 0.02), buildingAccentMat);
          cap.position.set(x, h - 0.01, z);
          rootGroup.add(cap);
        }
      });

      // 3. Origin Beacon (Pickup Brand — Champagne Gold) & Destination Beacon (Shopper — Emerald)
      const originPos = new THREE.Vector3(-2.85, 0.02, 0.35);
      const destPos = new THREE.Vector3(2.85, 0.02, -0.35);

      const createBeacon = (pos: THREE.Vector3, color: number) => {
        const grp = new THREE.Group();
        grp.position.copy(pos);

        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.42, 0.16, 24),
          new THREE.MeshStandardMaterial({ color: 0x1b1b22, metalness: 0.7, roughness: 0.25 })
        );
        pedestal.position.y = 0.08;
        grp.add(pedestal);

        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.55, 16),
          new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.85,
            metalness: 0.6,
            roughness: 0.2,
          })
        );
        core.position.y = 0.36;
        grp.add(core);

        const halo1 = new THREE.Mesh(
          new THREE.RingGeometry(0.36, 0.44, 32),
          new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
        );
        halo1.rotation.x = -Math.PI / 2;
        halo1.position.y = 0.06;
        grp.add(halo1);

        const halo2 = new THREE.Mesh(
          new THREE.RingGeometry(0.45, 0.52, 32),
          new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
        );
        halo2.rotation.x = -Math.PI / 2;
        halo2.position.y = 0.05;
        grp.add(halo2);

        rootGroup.add(grp);
        return { halo1, halo2 };
      };

      const originBeacon = createBeacon(originPos, 0xe6c367);
      const destBeacon = createBeacon(destPos, 0x10b981);
      animables.originHalo1 = originBeacon.halo1;
      animables.originHalo2 = originBeacon.halo2;
      animables.destHalo1 = destBeacon.halo1;
      animables.destHalo2 = destBeacon.halo2;

      // 4. Elevated 3D Quadratic Bezier Route Arc (Origin -> Apex -> Destination)
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(originPos.x, 0.72, originPos.z),
        new THREE.Vector3(0, 2.75, 0),
        new THREE.Vector3(destPos.x, 0.72, destPos.z)
      );
      animables.curve = curve;

      const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.036, 12, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0xe6c367,
        emissive: 0xd4af37,
        emissiveIntensity: 0.75,
        metalness: 0.8,
        roughness: 0.2,
        transparent: true,
        opacity: 0.85,
      });
      const routeArc = new THREE.Mesh(tubeGeo, tubeMat);
      rootGroup.add(routeArc);

      // Soft ground shadow route line directly underneath arc
      const groundPoints = curve.getPoints(32).map((p) => new THREE.Vector3(p.x, 0.04, p.z));
      const groundLineGeo = new THREE.BufferGeometry().setFromPoints(groundPoints);
      const groundLine = new THREE.Line(
        groundLineGeo,
        new THREE.LineBasicMaterial({ color: 0xe6c367, transparent: true, opacity: 0.35 })
      );
      rootGroup.add(groundLine);

      // 5. Gliding 3D Luxury Parcel & Courier Halo Craft
      const courierOrb = new THREE.Group();
      const parcel = createLuxuryParcel(0.76);
      courierOrb.add(parcel);

      const carrierRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.025, 12, 36),
        new THREE.MeshBasicMaterial({ color: 0xe6c367, transparent: true, opacity: 0.85 })
      );
      carrierRing.rotation.x = Math.PI / 2;
      carrierRing.position.y = -0.26;
      courierOrb.add(carrierRing);

      const underGlow = new THREE.PointLight(0xe6c367, 2.2, 4.5);
      underGlow.position.y = -0.35;
      courierOrb.add(underGlow);

      rootGroup.add(courierOrb);
      animables.courierOrb = courierOrb;
      animables.parcel = parcel;

      // 6. Luminous Trail Particles behind the gliding 3D parcel
      const trailCount = 24;
      const trailPositions = new Float32Array(trailCount * 3);
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      const trailMat = new THREE.PointsMaterial({
        color: 0xf5e1a4,
        size: 0.11,
        transparent: true,
        opacity: 0.75,
      });
      const trailPoints = new THREE.Points(trailGeo, trailMat);
      rootGroup.add(trailPoints);
      animables.trailPoints = trailPoints;
      animables.trailPositions = trailPositions;

      // 7. Victory Rising Sparkles at Destination (visible when Delivered)
      const vCount = 32;
      const vPos = new Float32Array(vCount * 3);
      for (let i = 0; i < vCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 0.15 + Math.random() * 0.7;
        vPos[i * 3] = destPos.x + Math.cos(ang) * rad;
        vPos[i * 3 + 1] = 0.2 + Math.random() * 2.2;
        vPos[i * 3 + 2] = destPos.z + Math.sin(ang) * rad;
      }
      const vGeo = new THREE.BufferGeometry();
      vGeo.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
      const vMat = new THREE.PointsMaterial({
        color: 0x34d399,
        size: 0.1,
        transparent: true,
        opacity: 0,
      });
      const victoryParticles = new THREE.Points(vGeo, vMat);
      rootGroup.add(victoryParticles);
      animables.victoryParticles = victoryParticles;
    }

    // Smooth Interactive Drag Orbit (Mouse + Touch)
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotY = mode === 'route' ? -0.18 : 0;
    let targetRotX = mode === 'route' ? 0.08 : 0.1;

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!interactive || !isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      targetRotY += dx * 0.008;
      targetRotX = Math.max(-0.45, Math.min(0.45, targetRotX + dy * 0.005));
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domEl = renderer.domElement;
    domEl.style.touchAction = 'pan-y';
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Responsive ResizeObserver
    const ro = new ResizeObserver(() => {
      if (!container || !renderer) return;
      const w = Math.max(container.clientWidth, 260);
      const h = Math.max(container.clientHeight, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // 60FPS Animation Loop
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (!isDragging) {
        if (mode === 'globe') {
          targetRotY += 0.0032;
        } else {
          // Subtle cinematic breathing sway when idle
          targetRotY = Math.sin(t * 0.28) * 0.28;
        }
      }

      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.07;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.07;

      if (animables.ambientStars) {
        animables.ambientStars.rotation.y = t * 0.04;
      }

      if (mode === 'globe') {
        if (animables.globeMesh) animables.globeMesh.rotation.y = t * 0.16;
        if (animables.globeWire) animables.globeWire.rotation.y = -t * 0.09;
        if (animables.orbitRing1) animables.orbitRing1.rotation.y = t * 0.72;
        if (animables.orbitRing2) animables.orbitRing2.rotation.y = -t * 0.54;
        if (animables.parcel) {
          animables.parcel.rotation.y = t * 0.9;
          animables.parcel.rotation.x = Math.sin(t * 1.1) * 0.25;
          animables.parcel.position.y = 0.55 + Math.sin(t * 1.8) * 0.2;
        }
      } else {
        const st = statusRef.current;

        // Pulsing Origin & Destination Radar Halos
        const p1 = (t * 0.85) % 1;
        const p2 = ((t * 0.85) + 0.5) % 1;
        if (animables.originHalo1) {
          const s = 1 + p1 * 1.45;
          animables.originHalo1.scale.set(s, s, 1);
          (animables.originHalo1.material as THREE.MeshBasicMaterial).opacity = (1 - p1) * 0.75;
        }
        if (animables.originHalo2) {
          const s = 1 + p2 * 1.45;
          animables.originHalo2.scale.set(s, s, 1);
          (animables.originHalo2.material as THREE.MeshBasicMaterial).opacity = (1 - p2) * 0.6;
        }
        if (animables.destHalo1) {
          const mult = st === 'delivered' ? 2.1 : 1.3;
          const s = 1 + p1 * mult;
          animables.destHalo1.scale.set(s, s, 1);
          (animables.destHalo1.material as THREE.MeshBasicMaterial).opacity = (1 - p1) * (st === 'delivered' ? 0.9 : 0.6);
        }
        if (animables.destHalo2) {
          const s = 1 + p2 * 1.5;
          animables.destHalo2.scale.set(s, s, 1);
          (animables.destHalo2.material as THREE.MeshBasicMaterial).opacity = (1 - p2) * 0.5;
        }

        // Dynamic 3D Parcel Motion Based on Live Dispatch Status!
        if (animables.courierOrb && animables.curve) {
          let progress = 0.04;
          if (st === 'delivered') {
            progress = 0.99;
          } else if (st === 'in_transit') {
            progress = (t * 0.26) % 1;
          } else if (st === 'picked_up') {
            progress = 0.18 + ((t * 0.18) % 0.65);
          } else if (st === 'accepted') {
            progress = 0.06 + Math.abs(Math.sin(t * 1.1)) * 0.09;
          } else {
            progress = 0.02;
          }

          const pt = animables.curve.getPoint(progress);
          const hoverY = Math.sin(t * 3.1) * 0.11;
          animables.courierOrb.position.set(pt.x, pt.y + hoverY, pt.z);
          if (animables.parcel) {
            animables.parcel.rotation.y = t * (st === 'in_transit' || st === 'picked_up' ? 1.8 : 0.95);
            animables.parcel.rotation.z = Math.sin(t * 2.2) * 0.12;
          }

          // Update shimmering light trail behind the gliding parcel
          if (animables.trailPoints && animables.trailPositions) {
            const count = animables.trailPositions.length / 3;
            for (let i = 0; i < count; i++) {
              const tp = Math.max(0, progress - i * 0.012);
              const tPt = animables.curve.getPoint(tp);
              animables.trailPositions[i * 3] = tPt.x + Math.sin(t * 4 + i) * 0.03;
              animables.trailPositions[i * 3 + 1] = tPt.y + Math.cos(t * 3 + i) * 0.03;
              animables.trailPositions[i * 3 + 2] = tPt.z;
            }
            animables.trailPoints.geometry.attributes.position.needsUpdate = true;
            (animables.trailPoints.material as THREE.PointsMaterial).opacity =
              st === 'picked_up' || st === 'in_transit' ? 0.85 : 0.2;
          }
        }

        // Victory emerald particles when delivered
        if (animables.victoryParticles) {
          const mat = animables.victoryParticles.material as THREE.PointsMaterial;
          mat.opacity = st === 'delivered' ? 0.85 : 0;
          if (st === 'delivered') {
            const posAttr = animables.victoryParticles.geometry.attributes.position as THREE.BufferAttribute;
            for (let i = 0; i < posAttr.count; i++) {
              let y = posAttr.getY(i) + 0.025;
              if (y > 2.6) y = 0.25;
              posAttr.setY(i, y);
            }
            posAttr.needsUpdate = true;
          }
        }
      }

      renderer?.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      renderer?.dispose();
    };
  }, [mode, interactive]);

  const statusBadge =
    status === 'delivered'
      ? { label: 'Delivered · Verified', color: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/15' }
      : status === 'in_transit'
      ? { label: 'Live In Transit', color: 'text-[var(--gold-accent)] border-[var(--gold-accent)]/40 bg-[var(--gold-accent)]/15' }
      : status === 'picked_up'
      ? { label: 'Parcel Collected', color: 'text-amber-300 border-amber-400/40 bg-amber-500/15' }
      : status === 'accepted'
      ? { label: 'Heading to Pickup', color: 'text-sky-300 border-sky-400/40 bg-sky-500/15' }
      : { label: 'Awaiting Rider', color: 'text-zinc-300 border-white/15 bg-white/10' };

  return (
    <div
      className={`relative overflow-hidden rounded-[28px] bg-[#07070b] border border-white/10 shadow-2xl select-none ${className}`}
    >
      {/* Subtle Ambient Radial Glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 22% 28%, rgba(230,195,103,0.16), transparent 52%), radial-gradient(circle at 78% 74%, rgba(16,185,129,0.14), transparent 52%)',
        }}
      />

      {/* WebGL Canvas Container */}
      {!webglFailed ? (
        <div
          ref={containerRef}
          className="relative z-10 w-full h-full min-h-[240px] cursor-grab active:cursor-grabbing"
        />
      ) : (
        <div className="relative z-10 w-full h-full min-h-[240px] flex flex-col items-center justify-center p-6 text-center">
          <div className="h-16 w-16 rounded-2xl bg-[var(--gold-accent)]/15 border border-[var(--gold-accent)]/40 flex items-center justify-center text-[var(--gold-accent)] font-editorial text-2xl animate-pulse">
            Ì
          </div>
          <p className="text-xs font-mono-luxury text-zinc-400 mt-3">
            Live Spatial Dispatch Radar Active
          </p>
        </div>
      )}

      {/* Floating 3D Glass HUD Overlays */}
      {mode === 'route' && (
        <>
          <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-20 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border backdrop-blur-md text-[10px] font-mono-luxury uppercase tracking-wider ${statusBadge.color}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current animate-ping" />
              <span>{statusBadge.label}</span>
            </span>

            <span className="px-2.5 py-1 rounded-full bg-black/60 border border-white/10 backdrop-blur-md text-[10px] font-mono-luxury text-zinc-300 uppercase tracking-wider">
              {zoneTier}
            </span>
          </div>

          <div className="pointer-events-none absolute bottom-3.5 left-3.5 right-3.5 z-20 flex items-end justify-between gap-2">
            <div className="px-3 py-1.5 rounded-2xl bg-black/70 border border-[var(--gold-accent)]/30 backdrop-blur-md max-w-[46%]">
              <span className="block text-[8.5px] font-mono-luxury uppercase tracking-widest text-[var(--gold-accent)]">
                Pickup Hub
              </span>
              <span className="block text-[11px] font-medium text-white truncate">
                {originLabel}
              </span>
            </div>

            {interactive && (
              <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-black/50 border border-white/10 text-[9px] font-mono-luxury text-zinc-400 uppercase tracking-widest backdrop-blur-md">
                Drag to orbit 3D
              </span>
            )}

            <div className="px-3 py-1.5 rounded-2xl bg-black/70 border border-emerald-500/35 backdrop-blur-md max-w-[46%] text-right">
              <span className="block text-[8.5px] font-mono-luxury uppercase tracking-widest text-emerald-400">
                Drop-Off
              </span>
              <span className="block text-[11px] font-medium text-white truncate">
                {destinationLabel}
              </span>
            </div>
          </div>
        </>
      )}

      {mode === 'globe' && (
        <div className="pointer-events-none absolute bottom-3.5 inset-x-4 z-20 flex items-center justify-between text-[10px] font-mono-luxury">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/65 border border-[var(--gold-accent)]/30 text-[var(--gold-accent)] backdrop-blur-md uppercase tracking-wider">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>ÌRÍSÍ Spatial Fleet</span>
          </span>
          <span className="px-2.5 py-1 rounded-full bg-black/55 border border-white/10 text-zinc-400 backdrop-blur-md uppercase tracking-wider">
            Drag 3D Globe
          </span>
        </div>
      )}
    </div>
  );
}

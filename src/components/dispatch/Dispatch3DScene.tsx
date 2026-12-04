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
  isDark?: boolean;
  className?: string;
  interactive?: boolean;
}

/**
 * ÌRÍSÍ Architectural Studio 3D WebGL Logistics Scene
 * - Matches ÌRÍSÍ's gallery-white / warm-alabaster editorial design system (and smoothly adapts to Dark Mode).
 * - mode="route": Apple-Maps-inspired matte porcelain 3D architectural city with soft daylight shadows,
 *   minimalist origin/destination pins, curved route path, and a sculpted 3D delivery scooter carrying
 *   an ivory ÌRÍSÍ luxury box smoothly gliding along the route.
 * - mode="globe": Clean ceramic architectural 3D globe with hairline latitude/longitude wireframe,
 *   orbiting courier beacon, and a gently spinning 3D ivory-and-ink ÌRÍSÍ packaging box.
 */
export default function Dispatch3DScene({
  mode = 'route',
  status = 'in_transit',
  originLabel = 'Pickup Studio',
  destinationLabel = 'Shopper Address',
  zoneTier = 'Same-City',
  isDark = false,
  className = '',
  interactive = true,
}: Dispatch3DSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef<DispatchJobStatus>(status);
  const [webglFailed, setWebglFailed] = useState(false);

  statusRef.current = status;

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

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 220);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.08 : 1.04;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Palette tuned to match ÌRÍSÍ Light (Gallery Alabaster) & Dark (Matte Charcoal)
    const palette = isDark
      ? {
          ground: 0x16161b,
          baseRim: 0x2a2a33,
          road: 0x22222a,
          buildingA: 0x23232c,
          buildingB: 0x1d1d25,
          buildingC: 0x2a2a35,
          gridMain: 0x2f2f39,
          gridSub: 0x202028,
          routeLine: 0xf4f4f6,
          originPin: 0xf4f4f6,
          destPin: 0x10b981,
          brass: 0xd4af37,
          parcelBox: 0xf5f3ee,
          parcelRibbon: 0x111114,
          scooterBody: 0xf4f4f6,
          scooterAccent: 0x111114,
          globeCore: 0x1e1e26,
          globeWire: 0x52525b,
        }
      : {
          ground: 0xf4f3ef,
          baseRim: 0xe4e2dc,
          road: 0xe7e5df,
          buildingA: 0xffffff,
          buildingB: 0xf7f6f2,
          buildingC: 0xefede7,
          gridMain: 0xe2e0da,
          gridSub: 0xeeece7,
          routeLine: 0x18181b,
          originPin: 0x111114,
          destPin: 0x059669,
          brass: 0xc4972e,
          parcelBox: 0xffffff,
          parcelRibbon: 0x111114,
          scooterBody: 0x18181b,
          scooterAccent: 0xc4972e,
          globeCore: 0xfbfaf7,
          globeWire: 0xd4d2cb,
        };

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    if (mode === 'globe') {
      camera.position.set(0, 0.7, 6.2);
    } else {
      camera.position.set(0, 5.4, 7.3);
    }
    camera.lookAt(0, 0, 0);

    // Clean Daylight Architectural Studio Lighting (Soft shadows, zero neon glare)
    const hemiLight = new THREE.HemisphereLight(
      isDark ? 0xd4d4d8 : 0xffffff,
      isDark ? 0x18181b : 0xe5e3dc,
      isDark ? 0.95 : 1.15
    );
    scene.add(hemiLight);

    const keyDirLight = new THREE.DirectionalLight(0xfffdf8, isDark ? 1.35 : 1.45);
    keyDirLight.position.set(6, 11, 7);
    keyDirLight.castShadow = true;
    keyDirLight.shadow.mapSize.width = 1024;
    keyDirLight.shadow.mapSize.height = 1024;
    keyDirLight.shadow.camera.near = 1;
    keyDirLight.shadow.camera.far = 30;
    keyDirLight.shadow.camera.left = -6.5;
    keyDirLight.shadow.camera.right = 6.5;
    keyDirLight.shadow.camera.top = 6.5;
    keyDirLight.shadow.camera.bottom = -6.5;
    keyDirLight.shadow.bias = -0.0005;
    scene.add(keyDirLight);

    const fillLight = new THREE.DirectionalLight(isDark ? 0x94a3b8 : 0xf4f0e6, 0.55);
    fillLight.position.set(-7, 5, -5);
    scene.add(fillLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Sculpted 3D Ivory-and-Ink ÌRÍSÍ Packaging Box (clean matte paperboard + obsidian ribbon + brass seal)
    const createEditorialParcel = (scale = 1) => {
      const grp = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.62 * scale, 0.44 * scale, 0.62 * scale),
        new THREE.MeshStandardMaterial({
          color: palette.parcelBox,
          roughness: 0.55,
          metalness: 0.05,
        })
      );
      box.castShadow = true;
      box.receiveShadow = true;
      grp.add(box);

      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(0.66 * scale, 0.1 * scale, 0.66 * scale),
        new THREE.MeshStandardMaterial({
          color: palette.parcelBox,
          roughness: 0.5,
          metalness: 0.06,
        })
      );
      lid.position.y = 0.2 * scale;
      lid.castShadow = true;
      grp.add(lid);

      const ribbonMat = new THREE.MeshStandardMaterial({
        color: palette.parcelRibbon,
        roughness: 0.4,
        metalness: 0.15,
      });
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.67 * scale, 0.47 * scale, 0.075 * scale), ribbonMat);
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.075 * scale, 0.47 * scale, 0.67 * scale), ribbonMat);
      r1.position.y = 0.02 * scale;
      r2.position.y = 0.02 * scale;
      grp.add(r1, r2);

      const waxSeal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085 * scale, 0.085 * scale, 0.04 * scale, 20),
        new THREE.MeshStandardMaterial({
          color: palette.brass,
          roughness: 0.28,
          metalness: 0.72,
        })
      );
      waxSeal.position.y = 0.27 * scale;
      grp.add(waxSeal);

      return grp;
    };

    // Sculpted Minimalist 3D Delivery Scooter + Rear ÌRÍSÍ Parcel Box
    const createDeliveryScooter = () => {
      const scooter = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: palette.scooterBody,
        roughness: 0.35,
        metalness: 0.22,
      });
      const wheelMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.75,
        metalness: 0.1,
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: palette.brass,
        roughness: 0.28,
        metalness: 0.75,
      });

      // Lower Deck Chassis
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.12, 0.3), bodyMat);
      deck.position.set(0, 0.18, 0);
      deck.castShadow = true;
      scooter.add(deck);

      // Front Leg Shield & Headlight Column
      const frontCol = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.26), bodyMat);
      frontCol.position.set(0.28, 0.38, 0);
      frontCol.rotation.z = -0.18;
      frontCol.castShadow = true;
      scooter.add(frontCol);

      // Handlebar
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 12), brassMat);
      handlebar.rotation.x = Math.PI / 2;
      handlebar.position.set(0.26, 0.59, 0);
      scooter.add(handlebar);

      // Warm Headlight Lens
      const headlight = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 14, 14),
        new THREE.MeshStandardMaterial({
          color: 0xfff8e1,
          emissive: 0xe6c367,
          emissiveIntensity: 0.75,
        })
      );
      headlight.position.set(0.36, 0.5, 0);
      scooter.add(headlight);

      // Minimalist Saddle Seat
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.09, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.65 })
      );
      seat.position.set(-0.04, 0.34, 0);
      scooter.add(seat);

      // Rear Parcel Box (The signature Ivory-and-Ink ÌRÍSÍ box!)
      const parcelBox = createEditorialParcel(0.54);
      parcelBox.position.set(-0.27, 0.42, 0);
      scooter.add(parcelBox);

      // Front & Rear Wheels
      const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.09, 20);
      const frontWheel = new THREE.Mesh(wheelGeo, wheelMat);
      frontWheel.rotation.x = Math.PI / 2;
      frontWheel.position.set(0.32, 0.14, 0);
      frontWheel.castShadow = true;

      const rearWheel = new THREE.Mesh(wheelGeo, wheelMat);
      rearWheel.rotation.x = Math.PI / 2;
      rearWheel.position.set(-0.28, 0.14, 0);
      rearWheel.castShadow = true;
      scooter.add(frontWheel, rearWheel);

      return { scooter, frontWheel, rearWheel, parcelBox };
    };

    const animables: {
      scooterGrp?: THREE.Group;
      frontWheel?: THREE.Mesh;
      rearWheel?: THREE.Mesh;
      deliveredParcel?: THREE.Group;
      curve?: THREE.CatmullRomCurve3;
      originRing?: THREE.Mesh;
      destRing?: THREE.Mesh;
      globeMesh?: THREE.Mesh;
      orbitRing?: THREE.Group;
      floatingParcel?: THREE.Group;
      celebrateGroup?: THREE.Group;
    } = {};

    if (mode === 'globe') {
      // === MODE B: CLEAN CERAMIC 3D ARCHITECTURAL GLOBE + FLOATING ÌRÍSÍ PARCEL ===
      const coreGeo = new THREE.IcosahedronGeometry(1.68, 3);
      const coreMat = new THREE.MeshStandardMaterial({
        color: palette.globeCore,
        roughness: 0.55,
        metalness: 0.06,
      });
      const globeMesh = new THREE.Mesh(coreGeo, coreMat);
      globeMesh.castShadow = true;
      globeMesh.receiveShadow = true;
      rootGroup.add(globeMesh);
      animables.globeMesh = globeMesh;

      // Fine Editorial Architectural Wireframe
      const wireMesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.71, 2),
        new THREE.MeshBasicMaterial({
          color: palette.globeWire,
          wireframe: true,
          transparent: true,
          opacity: isDark ? 0.35 : 0.65,
        })
      );
      globeMesh.add(wireMesh);

      // Minimalist Hub Pins on Globe Surface
      const hubs: Array<[number, number, number, boolean]> = [
        [0.45, 0.65, 1.5, true],
        [-0.85, 0.45, 1.38, false],
        [1.15, -0.35, 1.15, false],
        [-0.35, -0.95, 1.32, false],
        [0.85, 0.85, -1.18, true],
        [-1.15, 0.28, -1.15, false],
      ];
      hubs.forEach(([x, y, z, isEmerald]) => {
        const v = new THREE.Vector3(x, y, z).normalize().multiplyScalar(1.73);
        const pin = new THREE.Mesh(
          new THREE.SphereGeometry(isEmerald ? 0.075 : 0.055, 14, 14),
          new THREE.MeshStandardMaterial({
            color: isEmerald ? palette.destPin : palette.originPin,
            roughness: 0.3,
          })
        );
        pin.position.copy(v);
        globeMesh.add(pin);
      });

      // Sleek Brushed Orbital Ring with Riding Courier Node
      const orbitRing = new THREE.Group();
      orbitRing.rotation.set(0.32, 0, 0.18);
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(2.26, 0.014, 12, 96),
        new THREE.MeshStandardMaterial({ color: palette.brass, roughness: 0.3, metalness: 0.7 })
      );
      torus.rotation.x = Math.PI / 2;
      orbitRing.add(torus);

      const sat = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 16, 16),
        new THREE.MeshStandardMaterial({ color: palette.originPin, roughness: 0.25, metalness: 0.3 })
      );
      sat.position.set(2.26, 0, 0);
      orbitRing.add(sat);
      rootGroup.add(orbitRing);
      animables.orbitRing = orbitRing;

      // Sculpted Ivory-and-Ink ÌRÍSÍ Parcel Box floating smoothly alongside
      const floatingParcel = createEditorialParcel(0.92);
      floatingParcel.position.set(1.95, 0.48, 1.2);
      rootGroup.add(floatingParcel);
      animables.floatingParcel = floatingParcel;
    } else {
      // === MODE A: APPLE-MAPS STYLE 3D ARCHITECTURAL DIORAMA + SCULPTED DELIVERY SCOOTER ===
      // 1. Clean Rounded Architectural Plinth
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(4.75, 4.95, 0.28, 64),
        new THREE.MeshStandardMaterial({
          color: palette.ground,
          roughness: 0.85,
          metalness: 0.02,
        })
      );
      plinth.position.y = -0.15;
      plinth.receiveShadow = true;
      rootGroup.add(plinth);

      // Subtle Edge Bevel
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(4.76, 0.02, 12, 96),
        new THREE.MeshStandardMaterial({ color: palette.baseRim, roughness: 0.6 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.005;
      rootGroup.add(rim);

      // Subtle Architectural Street Grid
      const grid = new THREE.GridHelper(6.8, 14, palette.gridMain, palette.gridSub);
      grid.position.y = 0.002;
      rootGroup.add(grid);

      // Clean Curved Avenue Surface running from Origin to Destination
      const originPos = new THREE.Vector3(-2.75, 0.02, 0.55);
      const mid1 = new THREE.Vector3(-0.95, 0.02, -0.55);
      const mid2 = new THREE.Vector3(1.05, 0.02, 0.6);
      const destPos = new THREE.Vector3(2.75, 0.02, -0.45);

      const routeCurve = new THREE.CatmullRomCurve3([originPos, mid1, mid2, destPos]);
      animables.curve = routeCurve;

      // Smooth Road Ribbon sitting right on the studio ground
      const roadPoints = routeCurve.getPoints(64);
      const roadRibbon = new THREE.Mesh(
        new THREE.TubeGeometry(routeCurve, 64, 0.24, 8, false),
        new THREE.MeshStandardMaterial({ color: palette.road, roughness: 0.9 })
      );
      roadRibbon.scale.y = 0.06;
      roadRibbon.position.y = 0.01;
      roadRibbon.receiveShadow = true;
      rootGroup.add(roadRibbon);

      // Crisp Elevated Hairline Route Path
      const elevatedCurve = new THREE.CatmullRomCurve3(
        roadPoints.map((p) => new THREE.Vector3(p.x, 0.045, p.z))
      );
      const routeTrack = new THREE.Mesh(
        new THREE.TubeGeometry(elevatedCurve, 64, 0.028, 8, false),
        new THREE.MeshStandardMaterial({
          color: palette.routeLine,
          roughness: 0.35,
          metalness: 0.2,
        })
      );
      rootGroup.add(routeTrack);

      // 2. Sculpted Porcelain Architectural City Blocks (Soft daylight shadows!)
      const bMats = [
        new THREE.MeshStandardMaterial({ color: palette.buildingA, roughness: 0.68, metalness: 0.03 }),
        new THREE.MeshStandardMaterial({ color: palette.buildingB, roughness: 0.72, metalness: 0.02 }),
        new THREE.MeshStandardMaterial({ color: palette.buildingC, roughness: 0.75, metalness: 0.02 }),
      ];

      const blocks: Array<[number, number, number, number, number]> = [
        [-3.0, -1.6, 0.65, 0.95, 0.62],
        [-2.05, -2.05, 0.58, 0.68, 0.55],
        [-0.95, -2.15, 0.72, 1.35, 0.6],
        [0.25, -2.2, 0.58, 0.85, 0.58],
        [1.35, -1.95, 0.74, 1.45, 0.65],
        [2.55, -1.75, 0.62, 1.05, 0.58],
        [-2.75, 2.05, 0.62, 0.78, 0.58],
        [-1.6, 2.1, 0.68, 1.18, 0.62],
        [-0.45, 1.9, 0.55, 0.65, 0.55],
        [0.75, 2.2, 0.72, 1.3, 0.62],
        [1.95, 1.95, 0.6, 0.92, 0.58],
        [3.15, 1.15, 0.58, 0.75, 0.56],
        [-0.2, 0.45, 0.46, 0.48, 0.46],
        [0.4, -0.78, 0.48, 0.62, 0.48],
      ];

      blocks.forEach(([x, z, w, h, d], idx) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMats[idx % bMats.length]);
        mesh.position.set(x, h / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        rootGroup.add(mesh);
      });

      // 3. Minimalist Architectural Origin & Destination Pins
      const createArchitecturalPin = (pos: THREE.Vector3, color: number) => {
        const pinGrp = new THREE.Group();
        pinGrp.position.copy(pos);

        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.035, 0.62, 14),
          new THREE.MeshStandardMaterial({ color, roughness: 0.35 })
        );
        stem.position.y = 0.31;
        stem.castShadow = true;
        pinGrp.add(stem);

        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 20, 20),
          new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.15 })
        );
        head.position.y = 0.66;
        head.castShadow = true;
        pinGrp.add(head);

        const floorRing = new THREE.Mesh(
          new THREE.RingGeometry(0.24, 0.31, 32),
          new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
        );
        floorRing.rotation.x = -Math.PI / 2;
        floorRing.position.y = 0.025;
        pinGrp.add(floorRing);

        rootGroup.add(pinGrp);
        return floorRing;
      };

      animables.originRing = createArchitecturalPin(originPos, palette.originPin);
      animables.destRing = createArchitecturalPin(destPos, palette.destPin);

      // 4. Sculpted 3D Delivery Scooter riding along the avenue!
      const builtScooter = createDeliveryScooter();
      builtScooter.scooter.position.copy(originPos);
      rootGroup.add(builtScooter.scooter);
      animables.scooterGrp = builtScooter.scooter;
      animables.frontWheel = builtScooter.frontWheel;
      animables.rearWheel = builtScooter.rearWheel;

      // 5. Delivered Gift Box Reveal (appears gently next to destination pin when delivered)
      const deliveredParcel = createEditorialParcel(0.7);
      deliveredParcel.position.set(destPos.x - 0.55, 0.24, destPos.z + 0.45);
      deliveredParcel.scale.set(0.001, 0.001, 0.001);
      rootGroup.add(deliveredParcel);
      animables.deliveredParcel = deliveredParcel;
    }

    // Smooth Mouse & Touch 3D Orbit Controls
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotY = mode === 'route' ? -0.14 : 0;
    let targetRotX = mode === 'route' ? 0.06 : 0.08;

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
      targetRotY += dx * 0.0075;
      targetRotX = Math.max(-0.38, Math.min(0.42, targetRotX + dy * 0.0045));
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domEl = renderer.domElement;
    domEl.style.touchAction = 'pan-y';
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const ro = new ResizeObserver(() => {
      if (!container || !renderer) return;
      const w = Math.max(container.clientWidth, 260);
      const h = Math.max(container.clientHeight, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (!isDragging) {
        if (mode === 'globe') {
          targetRotY += 0.0028;
        } else {
          targetRotY = Math.sin(t * 0.22) * 0.22;
        }
      }

      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.07;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.07;

      if (mode === 'globe') {
        if (animables.globeMesh) animables.globeMesh.rotation.y = t * 0.14;
        if (animables.orbitRing) animables.orbitRing.rotation.y = t * 0.65;
        if (animables.floatingParcel) {
          animables.floatingParcel.rotation.y = t * 0.72;
          animables.floatingParcel.rotation.z = Math.sin(t * 0.9) * 0.12;
          animables.floatingParcel.position.y = 0.45 + Math.sin(t * 1.6) * 0.16;
        }
      } else {
        const st = statusRef.current;
        const p = (t * 0.7) % 1;

        if (animables.originRing) {
          const s = 1 + p * 1.3;
          animables.originRing.scale.set(s, s, 1);
          (animables.originRing.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.55;
        }
        if (animables.destRing) {
          const s = 1 + p * (st === 'delivered' ? 1.9 : 1.25);
          animables.destRing.scale.set(s, s, 1);
          (animables.destRing.material as THREE.MeshBasicMaterial).opacity = (1 - p) * (st === 'delivered' ? 0.75 : 0.45);
        }

        // Smooth 3D Scooter Driving Animation Along Curve Tangent!
        if (animables.scooterGrp && animables.curve) {
          let u = 0.03;
          let spinningWheels = false;
          if (st === 'delivered') {
            u = 0.95;
          } else if (st === 'in_transit') {
            u = (t * 0.22) % 1;
            spinningWheels = true;
          } else if (st === 'picked_up') {
            u = 0.12 + ((t * 0.16) % 0.75);
            spinningWheels = true;
          } else if (st === 'accepted') {
            u = 0.04 + Math.abs(Math.sin(t * 0.9)) * 0.08;
            spinningWheels = true;
          }

          const pt = animables.curve.getPointAt(Math.min(0.99, Math.max(0.01, u)));
          const tangent = animables.curve.getTangentAt(Math.min(0.99, Math.max(0.01, u)));
          const bounceY = spinningWheels ? Math.abs(Math.sin(t * 14)) * 0.025 : 0;

          animables.scooterGrp.position.set(pt.x, 0.02 + bounceY, pt.z);
          const heading = Math.atan2(-tangent.z, tangent.x);
          animables.scooterGrp.rotation.y = heading;

          if (spinningWheels) {
            if (animables.frontWheel) animables.frontWheel.rotation.y -= 0.22;
            if (animables.rearWheel) animables.rearWheel.rotation.y -= 0.22;
          }
        }

        // Smooth scale pop for delivered parcel box
        if (animables.deliveredParcel) {
          const targetS = st === 'delivered' ? 1 : 0.001;
          const nextS = animables.deliveredParcel.scale.x + (targetS - animables.deliveredParcel.scale.x) * 0.1;
          animables.deliveredParcel.scale.set(nextS, nextS, nextS);
          if (st === 'delivered') {
            animables.deliveredParcel.rotation.y = t * 0.8;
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
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      renderer?.dispose();
    };
  }, [mode, interactive, isDark]);

  const statusMeta =
    status === 'delivered'
      ? { label: 'Delivered', dot: 'bg-emerald-500' }
      : status === 'in_transit'
      ? { label: 'In Transit', dot: 'bg-[var(--gold-accent)]' }
      : status === 'picked_up'
      ? { label: 'Picked Up', dot: 'bg-amber-500' }
      : status === 'accepted'
      ? { label: 'En Route to Pickup', dot: 'bg-sky-500' }
      : { label: 'Awaiting Rider', dot: 'bg-zinc-400' };

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] select-none transition-colors ${
        isDark
          ? 'bg-gradient-to-b from-[#16161c] to-[#101014]'
          : 'bg-gradient-to-b from-[#faf9f6] to-[#efede8]'
      } ${className}`}
    >
      {!webglFailed ? (
        <div
          ref={containerRef}
          className="relative z-10 w-full h-full min-h-[240px] cursor-grab active:cursor-grabbing"
        />
      ) : (
        <div className="relative z-10 w-full h-full min-h-[240px] flex flex-col items-center justify-center p-6 text-center">
          <span className="font-editorial text-2xl text-[var(--text-primary)]">ÌRÍSÍ Dispatch</span>
          <span className="text-xs text-[var(--text-muted)] mt-1">Live route telemetry active</span>
        </div>
      )}

      {/* Minimalist Frosted ÌRÍSÍ Studio HUD */}
      {mode === 'route' && (
        <>
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] backdrop-blur-md text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-primary)] shadow-xs">
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot} animate-pulse`} />
              <span>{statusMeta.label}</span>
            </span>

            <span className="px-2.5 py-1 rounded-full bg-[var(--bg-surface)]/85 border border-[var(--border-subtle)] backdrop-blur-md text-[10px] font-mono-luxury text-[var(--text-secondary)] uppercase tracking-wider">
              {zoneTier}
            </span>
          </div>

          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex items-end justify-between gap-2">
            <div className="px-3 py-1.5 rounded-2xl bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] backdrop-blur-md max-w-[44%] shadow-xs">
              <span className="block text-[8.5px] font-mono-luxury uppercase tracking-widest text-[var(--text-muted)]">
                Pickup
              </span>
              <span className="block text-[11px] font-medium text-[var(--text-primary)] truncate">
                {originLabel}
              </span>
            </div>

            {interactive && (
              <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-[9px] font-mono-luxury text-[var(--text-muted)] uppercase tracking-widest backdrop-blur-md">
                Drag 3D View
              </span>
            )}

            <div className="px-3 py-1.5 rounded-2xl bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] backdrop-blur-md max-w-[44%] text-right shadow-xs">
              <span className="block text-[8.5px] font-mono-luxury uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                Drop-Off
              </span>
              <span className="block text-[11px] font-medium text-[var(--text-primary)] truncate">
                {destinationLabel}
              </span>
            </div>
          </div>
        </>
      )}

      {mode === 'globe' && (
        <div className="pointer-events-none absolute bottom-3.5 inset-x-4 z-20 flex items-center justify-between text-[10px] font-mono-luxury">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] text-[var(--text-primary)] backdrop-blur-md uppercase tracking-wider shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Interactive 3D Dispatch</span>
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[var(--bg-surface)]/85 border border-[var(--border-subtle)] text-[var(--text-muted)] backdrop-blur-md uppercase tracking-wider">
            Drag to Spin
          </span>
        </div>
      )}
    </div>
  );
}

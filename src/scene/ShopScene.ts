import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import posterRetroHkUrl from '../assets/poster_retro_hk.jpg';
import { SKU_BY_ID, STOCK_CATALOG } from '../data/catalog';
import type { InventoryMap, ProductSKU, ShopUpgrades, WeatherMode } from '../data/types';
import {
  createBottleReturnCrate,
  createCustomerRig,
  createFishballWarmer,
  createHKProductMesh,
  createHKStreetVehicle,
  createShopCatOnStool,
  createYellowBeacon,
  type BottleCrateHandle,
  type CustomerRigHandle,
  type FishballWarmerHandle,
  type ShopCatHandle,
} from './models';
import {
  createRetroTvScreenCanvas,
  createWallClockCanvas,
  getQtyBadgeTexture,
  makeCalendarTexture,
  makeCheckeredFloorTextures,
  makeDairyFarmTexture,
  makeFaiChunTexture,
  makeFridgeHeaderTexture,
  makeHKMosaicTileTextures,
  makeNeonSignTexture,
  makeNewspaperTexture,
  makePlasterWallTexture,
  makePriceBoardTexture,
  makeShutterTexture,
  makeVerticalNeonTexture,
  makeWetRoadTexture,
  makeWoodTexture,
} from './textures';

/**
 * Verified non-overlapping 3D spatial layout constants (exported for automated Vitest spatial checks!)
 */
export const SPATIAL_LAYOUT = {
  iceCreamFreezer: { x: 3.08, y: 0.41, z: 1.05, w: 0.78, d: 0.86 },
  iceCreamBeacon: { x: 3.08, y: 1.04, z: 1.05 },
  cardboardBox: { x: 2.08, y: 0.0, z: 0.42, w: 0.56, d: 0.46 },
  snackShelf: { x: 3.15, y: 0.0, z: -0.65, w: 0.62, d: 2.25 },
  fridge: { x: -3.08, y: 0.0, z: -0.35, w: 0.82, d: 2.26 },
  gacha: { x: -2.12, y: 0.0, z: -2.05, w: 0.52, d: 0.52 },
  bottleCrate: { x: -2.48, y: 0.0, z: 1.55, w: 0.48, d: 0.38 },
  shopCatStool: { x: -1.85, y: 0.0, z: 0.55, w: 0.42, d: 0.42 },
  counter: { x: -0.1, y: 0.0, z: 1.25, w: 2.65, d: 0.68 },
  cashRegister: { x: -1.12, y: 0.98, z: 1.26 },
  manekiNeko: { x: -0.78, y: 0.98, z: 1.38 },
  fishballWarmer: { x: 0.92, y: 0.98, z: 1.25 },
  rightWallPlaque: { x: 3.45, y: 2.28, z: 1.05 },
  rightWallCalendar: { x: 3.45, y: 2.02, z: 2.02 },
  rightWallPowerBox: { x: 3.46, y: 1.28, z: 2.52 },
  newspaperMat: { x: -0.15, y: 0.014, z: -2.35 },
  customerWaitSpot: { x: 0.05, y: 0.0, z: 0.35 },
  customerQueueSpot: { x: 0.98, y: 0.0, z: -1.35 },
} as const;

export interface ShelfSlot {
  index: number;
  pos: THREE.Vector3;
  skuId: string | null;
  mesh: THREE.Group | null;
  padMat: THREE.MeshBasicMaterial;
  beacon: THREE.Group;
  badgeSprite: THREE.Sprite;
  hit: THREE.Mesh;
}

export interface PuddleItem {
  mesh: THREE.Mesh;
  name: string;
  active: boolean;
}

export interface StainItem {
  mesh: THREE.Mesh;
  active: boolean;
}

export class ShopScene {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  public bloomEnabled = false;

  public readonly interactiveMeshes: THREE.Object3D[] = [];
  public readonly raycaster = new THREE.Raycaster();
  public readonly handAnchor = new THREE.Group();

  // Key animated & stateful 3D handles
  public shutterMesh!: THREE.Mesh;
  public shutterClosed = true;
  public powerOn = false;
  public fridgeColdOn = false;
  public newspaperMatMesh!: THREE.Mesh;
  public newspaperMatLaid = false;

  public shelfSlots: ShelfSlot[] = [];
  public floorPuddles: PuddleItem[] = [];
  public counterStains: StainItem[] = [];

  public fridgeBeacon!: THREE.Group;
  public iceCreamBeacon!: THREE.Group;
  public registerBeacon!: THREE.Group;
  public boxBeacon!: THREE.Group;

  public registerDrawer!: THREE.Mesh;
  public registerDrawerOpen = false;
  public manekiPaw!: THREE.Mesh;
  public ceilingFan!: THREE.Group;
  public calendarMesh!: THREE.Mesh;

  public fishballWarmer!: FishballWarmerHandle;
  public shopCat!: ShopCatHandle;
  public bottleCrate!: BottleCrateHandle;
  public primaryCustomer!: CustomerRigHandle;
  public queueCustomer!: CustomerRigHandle;

  // Upgrade meshes
  public tvGroup!: THREE.Group;
  public tvScreenCtrl!: ReturnType<typeof createRetroTvScreenCanvas>;
  public neon24hGroup!: THREE.Group;
  public gachaGroup!: THREE.Group;
  public raffleGroup!: THREE.Group;
  public wallClockCtrl!: ReturnType<typeof createWallClockCanvas>;

  // Lighting & Atmosphere
  private ambientLight!: THREE.AmbientLight;
  private hemiLight!: THREE.HemisphereLight;
  private tungstenLight!: THREE.PointLight;
  private midShopLight!: THREE.PointLight;
  private fridgeLight!: THREE.PointLight;
  private neonRedLight!: THREE.PointLight;
  private neonCyanLight!: THREE.PointLight;
  private sunLight!: THREE.DirectionalLight;
  private sunBeamMesh!: THREE.Mesh;
  private dustPoints!: THREE.Points;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;

  // Living street vehicles
  private minibus!: THREE.Group;
  private taxi!: THREE.Group;
  private weatherMode: WeatherMode = 'clear';
  private lightningTimer = 0;

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1b263b);
    this.scene.fog = new THREE.FogExp2(0x1b263b, 0.032);

    const initW = Math.max(320, container.clientWidth || window.innerWidth || 800);
    const initH = Math.max(240, container.clientHeight || window.innerHeight || 600);

    this.camera = new THREE.PerspectiveCamera(64, initW / initH, 0.08, 75);
    this.camera.position.set(0.0, 1.58, 2.35);
    this.handAnchor.position.set(0.24, -0.22, -0.5);
    this.camera.add(this.handAnchor);
    this.scene.add(this.camera);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'default',
      });
    } catch {
      renderer = new THREE.WebGLRenderer({ antialias: false });
    }
    this.renderer = renderer;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(initW, initH);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Lightweight warm PMREM environment (skip on iOS/iPadOS WKWebView to prevent slow/OOM startup)
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!isIOS) {
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const roomEnv = new RoomEnvironment();
        this.scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
        this.scene.environmentIntensity = 0.42;
        roomEnv.dispose();
        pmrem.dispose();
      } catch {
        // Proceed cleanly with direct lights
      }
    }

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        const rw = container.clientWidth || window.innerWidth;
        const rh = container.clientHeight || window.innerHeight;
        if (rw > 0 && rh > 0) this.resize(rw, rh);
      });
      ro.observe(container);
    }

    this.buildLighting();
    this.buildArchitectureAndStreet();
    this.buildCounterAndProps();
    this.buildFridgeShelfFreezerBox();
    this.buildUpgrades();
    this.buildAtmosphereAndParticles();
    this.buildCustomers();

    // Ensure initial day lighting matches sunlit morning
    this.updateTimeAndWeatherVisuals(9.5, 'clear');
  }

  private ensureComposer(): boolean {
    if (this.composer) return true;
    try {
      const sz = new THREE.Vector2();
      this.renderer.getSize(sz);
      const w = Math.max(320, sz.x);
      const h = Math.max(240, sz.y);
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.3, 0.55, 0.85);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      return true;
    } catch {
      this.composer = null;
      this.bloomPass = null;
      this.bloomEnabled = false;
      return false;
    }
  }

  private registerInteractive(obj: THREE.Object3D): void {
    this.interactiveMeshes.push(obj);
  }

  private buildLighting(): void {
    this.ambientLight = new THREE.AmbientLight(0xffe7cc, 0.68);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xffe4be, 0x4b3124, 0.52);
    this.scene.add(this.hemiLight);

    // Warm overhead Hong Kong green-enamel pendant lamp over counter
    this.tungstenLight = new THREE.PointLight(0xffbe6b, 1.4, 10.5, 1.4);
    this.tungstenLight.position.set(0.0, 2.72, 1.15);
    this.tungstenLight.castShadow = true;
    this.tungstenLight.shadow.mapSize.set(512, 512);
    this.tungstenLight.shadow.bias = -0.0012;
    this.scene.add(this.tungstenLight);

    this.midShopLight = new THREE.PointLight(0xffdfb0, 0.85, 8.5, 1.5);
    this.midShopLight.position.set(0.4, 2.95, -0.8);
    this.scene.add(this.midShopLight);

    this.fridgeLight = new THREE.PointLight(0x7dd3fc, 1.4, 5.5, 1.5);
    this.fridgeLight.position.set(-2.5, 1.45, -0.35);
    this.scene.add(this.fridgeLight);

    this.neonRedLight = new THREE.PointLight(0xff3864, 2.4, 12.0, 1.3);
    this.neonRedLight.position.set(0.0, 2.85, -3.95);
    this.scene.add(this.neonRedLight);

    this.neonCyanLight = new THREE.PointLight(0x2dd4bf, 1.9, 11.0, 1.3);
    this.neonCyanLight.position.set(2.6, 2.4, -4.6);
    this.scene.add(this.neonCyanLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 0.9);
    this.sunLight.position.set(-4, 6.5, -11);
    this.scene.add(this.sunLight);
  }

  private buildArchitectureAndStreet(): void {
    const floorTex = makeCheckeredFloorTextures();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 6.8),
      new THREE.MeshStandardMaterial({
        map: floorTex.map,
        roughnessMap: floorTex.roughnessMap,
        roughness: 0.45,
        metalness: 0.06,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Ceiling + warm wooden rafters
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 6.8),
      new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.85 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 3.45;
    this.scene.add(ceiling);

    // Classic Green-and-White Mosaic Lower Walls + Vintage Warm Plaster Upper Walls
    const mosaic = makeHKMosaicTileTextures();
    const mosaicMat = new THREE.MeshStandardMaterial({
      map: mosaic.map,
      bumpMap: mosaic.bumpMap,
      bumpScale: 0.015,
      roughness: 0.32,
      metalness: 0.06,
    });
    const plasterMat = new THREE.MeshStandardMaterial({
      map: makePlasterWallTexture(),
      roughness: 0.82,
    });

    const addDualWall = (w: number, x: number, z: number, rotY: number) => {
      const lower = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.48), mosaicMat);
      lower.position.set(x, 0.74, z);
      lower.rotation.y = rotY;
      lower.receiveShadow = true;

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.06, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x1e523c, roughness: 0.4 }),
      );
      trim.position.set(x, 1.49, z);
      trim.rotation.y = rotY;

      const upper = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.98), plasterMat);
      upper.position.set(x, 2.47, z);
      upper.rotation.y = rotY;
      upper.receiveShadow = true;

      this.scene.add(lower, trim, upper);
    };

    // Left wall (x = -3.55), Right wall (x = 3.55), Back wall (z = 3.35)
    addDualWall(6.8, -3.55, 0, Math.PI / 2);
    addDualWall(6.8, 3.55, 0, -Math.PI / 2);
    addDualWall(7.2, 0, 3.35, Math.PI);

    // Shopfront pillars (framing wide street opening at z = -3.25)
    const pillarGeo = new THREE.BoxGeometry(0.9, 3.45, 0.34);
    const pillarL = new THREE.Mesh(pillarGeo, mosaicMat);
    pillarL.position.set(-3.12, 1.725, -3.25);
    const pillarR = new THREE.Mesh(pillarGeo, mosaicMat);
    pillarR.position.set(3.12, 1.725, -3.25);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 0.36), mosaicMat);
    lintel.position.set(0, 3.16, -3.25);
    this.scene.add(pillarL, pillarR, lintel);

    // Metal Roller Shutter (controlled STRICTLY via HUD button per Locked Rule #2!)
    this.shutterMesh = new THREE.Mesh(
      new THREE.BoxGeometry(5.38, 2.86, 0.08),
      new THREE.MeshStandardMaterial({
        map: makeShutterTexture(),
        roughness: 0.48,
        metalness: 0.42,
      }),
    );
    this.shutterMesh.position.set(0, 1.43, -3.18);
    this.scene.add(this.shutterMesh);

    // Classic HK Red-and-White Striped Canvas Awning outside shopfront
    const awningCanvas = document.createElement('canvas');
    awningCanvas.width = 256;
    awningCanvas.height = 128;
    const actx = awningCanvas.getContext('2d')!;
    for (let i = 0; i < 8; i++) {
      actx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fff7ea';
      actx.fillRect(i * 32, 0, 32, 128);
    }
    const awningTex = new THREE.CanvasTexture(awningCanvas);
    awningTex.colorSpace = THREE.SRGBColorSpace;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.08, 1.35),
      new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.7 }),
    );
    awning.position.set(0, 3.05, -3.98);
    awning.rotation.x = 0.28;
    this.scene.add(awning);

    // Main Glowing Neon Signboard outside: 聯發士多 LUEN FAT STORE
    const mainNeonMat = new THREE.MeshBasicMaterial({
      map: makeNeonSignTexture('聯發士多', 'LUEN FAT STORE · 1984', '#2dd4bf', '#ff4d6d'),
    });
    const mainNeon = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.96, 0.14), mainNeonMat);
    mainNeon.position.set(0, 3.68, -3.55);
    this.scene.add(mainNeon);

    // Festive Doorway Fai Chun (揮春) on both pillars
    const fcL = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.88),
      new THREE.MeshStandardMaterial({ map: makeFaiChunTexture('生意興隆'), roughness: 0.65 }),
    );
    fcL.position.set(-2.95, 2.05, -3.06);
    const fcR = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.88),
      new THREE.MeshStandardMaterial({ map: makeFaiChunTexture('出入平安'), roughness: 0.65 }),
    );
    fcR.position.set(2.95, 2.05, -3.06);
    this.scene.add(fcL, fcR);

    // Vintage HK Price Board on left wall near front
    const priceBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.02, 1.36),
      new THREE.MeshStandardMaterial({ map: makePriceBoardTexture(), roughness: 0.55 }),
    );
    priceBoard.position.set(-3.5, 2.15, -2.05);
    priceBoard.rotation.y = Math.PI / 2;
    this.scene.add(priceBoard);

    // AI-Generated Vintage HK Tuck Shop Poster (framed on back wall & right-front wall!)
    const posterTex = new THREE.TextureLoader().load(posterRetroHkUrl);
    posterTex.colorSpace = THREE.SRGBColorSpace;
    const posterFrame = new THREE.Group();
    const frameBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.22, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.55 }),
    );
    const posterFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 1.14),
      new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.45 }),
    );
    posterFace.position.z = 0.024;
    posterFrame.add(frameBack, posterFace);
    posterFrame.position.set(-0.2, 2.08, 3.3);
    posterFrame.rotation.y = Math.PI;
    this.scene.add(posterFrame);

    // Also place a charming framed print on left wall behind the cat!
    const posterFrame2 = posterFrame.clone();
    posterFrame2.scale.setScalar(0.82);
    posterFrame2.position.set(-3.5, 2.12, 1.42);
    posterFrame2.rotation.y = Math.PI / 2;
    this.scene.add(posterFrame2);

    // Working Analog Wall Clock on back wall
    this.wallClockCtrl = createWallClockCanvas();
    const clockMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 28),
      new THREE.MeshStandardMaterial({ map: this.wallClockCtrl.texture, roughness: 0.4 }),
    );
    clockMesh.position.set(1.25, 2.38, 3.31);
    clockMesh.rotation.y = Math.PI;
    this.scene.add(clockMesh);

    // Retro Green Enamel Pendant Lamp hanging over counter
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.72, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e1b24 }),
    );
    cord.position.set(0.0, 3.1, 1.15);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.16, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.25, metalness: 0.3, side: THREE.DoubleSide }),
    );
    shade.position.set(0.0, 2.74, 1.15);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe5a3 }),
    );
    bulb.position.set(0.0, 2.66, 1.15);
    this.scene.add(cord, shade, bulb);

    // Rotating Retro Green Ceiling Fan overhead
    this.ceilingFan = new THREE.Group();
    this.ceilingFan.position.set(0.1, 3.22, -0.85);
    const fanRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.32, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e523c, metalness: 0.5, roughness: 0.3 }),
    );
    fanRod.position.y = 0.14;
    const fanHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.07, 16),
      new THREE.MeshStandardMaterial({ color: 0x15803d, metalness: 0.45, roughness: 0.3 }),
    );
    this.ceilingFan.add(fanRod, fanHub);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x26684c, roughness: 0.35, metalness: 0.35 });
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.016, 0.14), bladeMat);
      const a = (i / 4) * Math.PI * 2;
      b.position.set(Math.cos(a) * 0.42, -0.01, Math.sin(a) * 0.42);
      b.rotation.y = -a;
      b.rotation.x = 0.14;
      this.ceilingFan.add(b);
    }
    this.scene.add(this.ceilingFan);

    // === RIGHT WALL DECOR (Verified Coordinates from GDD!) ===
    // 1. Lucky Cat Wall Plaque at (3.45, 2.28, 1.05)
    const plaqueTex = makeFaiChunTexture('招財進寶');
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.72),
      new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.6 }),
    );
    plaque.position.set(
      SPATIAL_LAYOUT.rightWallPlaque.x,
      SPATIAL_LAYOUT.rightWallPlaque.y,
      SPATIAL_LAYOUT.rightWallPlaque.z,
    );
    plaque.rotation.y = -Math.PI / 2;
    this.scene.add(plaque);

    // 2. Tear-Off Tung Shing Calendar at (3.45, 2.02, 2.02)
    this.calendarMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.52),
      new THREE.MeshStandardMaterial({ map: makeCalendarTexture(6, 1), roughness: 0.55 }),
    );
    this.calendarMesh.position.set(
      SPATIAL_LAYOUT.rightWallCalendar.x,
      SPATIAL_LAYOUT.rightWallCalendar.y,
      SPATIAL_LAYOUT.rightWallCalendar.z,
    );
    this.calendarMesh.rotation.y = -Math.PI / 2;
    this.scene.add(this.calendarMesh);

    // 3. Vintage Power Switch Box at (3.46, 1.28, 2.52)
    const powerGroup = new THREE.Group();
    powerGroup.position.set(
      SPATIAL_LAYOUT.rightWallPowerBox.x,
      SPATIAL_LAYOUT.rightWallPowerBox.y,
      SPATIAL_LAYOUT.rightWallPowerBox.z,
    );
    const pBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.34, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.5 }),
    );
    const pLever = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
    );
    pLever.position.set(-0.07, 0.03, 0);
    const pHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.52, 0.42),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    pHit.userData = { interactive: true, type: 'power_switch', label: '點擊開關店舖總電掣・着霓虹燈' };
    powerGroup.add(pBox, pLever, pHit);
    this.scene.add(powerGroup);
    this.registerInteractive(pHit);

    // === LIVING HONG KONG TONG LAU STREET OUTSIDE (z = -3.4 to -20) ===
    const sidewalk = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.72 }),
    );
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.set(0, -0.02, -4.9);
    this.scene.add(sidewalk);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 7.6),
      new THREE.MeshStandardMaterial({
        map: makeWetRoadTexture(),
        roughness: 0.26,
        metalness: 0.18,
      }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.05, -10.2);
    this.scene.add(road);

    // Across-the-street Hong Kong Tong Lau buildings with warm apartment windows & overhanging neon signs!
    const bldgColors = [0x8b6e58, 0x6d7f78, 0x9b7e65, 0x736b7a, 0x87685c];
    for (let i = -2; i <= 2; i++) {
      const bw = 5.4;
      const bh = 11 + (Math.abs(i) % 2) * 2.5;
      const bldg = new THREE.Group();
      bldg.position.set(i * 5.8, bh / 2 - 0.1, -16.5);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 4.2),
        new THREE.MeshStandardMaterial({ color: bldgColors[(i + 5) % bldgColors.length], roughness: 0.85 }),
      );
      bldg.add(body);

      // Warm lit Hong Kong apartment windows + AC boxes
      for (let floorIdx = 0; floorIdx < 4; floorIdx++) {
        for (let winIdx = -1; winIdx <= 1; winIdx++) {
          const lit = (floorIdx + winIdx + i + 10) % 3 !== 0;
          const wMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.95, 1.15),
            lit
              ? new THREE.MeshBasicMaterial({ color: floorIdx % 2 === 0 ? 0xffe4a0 : 0xbef2d8 })
              : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }),
          );
          wMesh.position.set(winIdx * 1.55, -bh / 2 + 2.8 + floorIdx * 2.15, 2.13);
          bldg.add(wMesh);

          if ((winIdx + floorIdx) % 2 === 0) {
            const ac = new THREE.Mesh(
              new THREE.BoxGeometry(0.55, 0.36, 0.38),
              new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.6 }),
            );
            ac.position.set(winIdx * 1.55 + 0.32, -bh / 2 + 2.15 + floorIdx * 2.15, 2.28);
            bldg.add(ac);
          }
        }
      }
      this.scene.add(bldg);
    }

    // Overhanging Hong Kong Street Vertical Neon Signs
    const streetSigns: Array<[string, number, number, number, string, string]> = [
      ['大押', -5.4, 4.6, -12.6, '#fb7185', '#fde047'],
      ['冰室', -1.8, 5.2, -13.1, '#2dd4bf', '#fff7ea'],
      ['涼茶', 2.4, 4.4, -12.8, '#34d399', '#fef08a'],
      ['金行', 6.1, 5.0, -13.2, '#f59e0b', '#ff4d6d'],
    ];
    streetSigns.forEach(([txt, sx, sy, sz, bc, tc]) => {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 2.65, 0.14),
        new THREE.MeshBasicMaterial({ map: makeVerticalNeonTexture(txt, bc, tc) }),
      );
      sign.position.set(sx, sy, sz);
      this.scene.add(sign);
    });

    // Animated Passing Hong Kong Red Minibus & Urban Taxi!
    this.minibus = createHKStreetVehicle('minibus');
    this.minibus.position.set(-16, 0, -8.8);
    this.scene.add(this.minibus);

    this.taxi = createHKStreetVehicle('taxi');
    this.taxi.position.set(16, 0, -11.4);
    this.taxi.rotation.y = Math.PI;
    this.scene.add(this.taxi);
  }

  private buildCounterAndProps(): void {
    const woodTex = makeWoodTexture('#8c4f2b', '#633318');
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.45 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 });

    // Main Tuck Shop Counter (x = -0.1, z = 1.25, w = 2.65, h = 0.98)
    const counterGroup = new THREE.Group();
    counterGroup.position.set(SPATIAL_LAYOUT.counter.x, 0, SPATIAL_LAYOUT.counter.z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.94, 0.66), woodMat);
    body.position.y = 0.47;
    body.castShadow = true;
    body.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.05, 0.72), topMat);
    top.position.y = 0.955;
    top.receiveShadow = true;
    counterGroup.add(body, top);
    this.scene.add(counterGroup);

    // 3D Retro Cash Register at (-1.12, 0.98, 1.26)
    const regGroup = new THREE.Group();
    regGroup.position.set(
      SPATIAL_LAYOUT.cashRegister.x,
      SPATIAL_LAYOUT.cashRegister.y,
      SPATIAL_LAYOUT.cashRegister.z,
    );
    const regMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.45 });
    const regBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.36), regMat);
    regBase.position.y = 0.07;
    const regTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.24), regMat);
    regTop.position.set(0, 0.22, -0.04);
    const regDisplay = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x34d399 }),
    );
    regDisplay.position.set(0, 0.35, -0.06);

    // Sliding cash drawer!
    this.registerDrawer = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.09, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.5 }),
    );
    this.registerDrawer.position.set(0, 0.055, 0.04);

    this.registerBeacon = createYellowBeacon();
    this.registerBeacon.position.set(0, 0.54, 0);
    this.registerBeacon.visible = false;

    const regHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.52, 0.5),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    regHit.position.y = 0.24;
    regHit.userData = { interactive: true, type: 'cash_register', label: '點擊彈開收銀機錢箱找續' };
    regGroup.add(regBase, regTop, regDisplay, this.registerDrawer, this.registerBeacon, regHit);
    this.scene.add(regGroup);
    this.registerInteractive(regHit);

    // Animated Waving Maneki-Neko (招財貓) at (-0.78, 0.98, 1.38)
    const catGroup = new THREE.Group();
    catGroup.position.set(
      SPATIAL_LAYOUT.manekiNeko.x,
      SPATIAL_LAYOUT.manekiNeko.y,
      SPATIAL_LAYOUT.manekiNeko.z,
    );
    const ceramicWhite = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.22 });
    const cBody = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), ceramicWhite);
    cBody.scale.set(1, 1.25, 0.95);
    cBody.position.y = 0.1;
    const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), ceramicWhite);
    cHead.position.y = 0.22;
    const cBib = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.015, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
    );
    cBib.rotation.x = Math.PI / 2;
    cBib.position.y = 0.17;
    this.manekiPaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.06, 6, 8), ceramicWhite);
    this.manekiPaw.position.set(0.075, 0.2, 0.02);
    const catHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.36, 0.28),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    catHit.position.y = 0.18;
    catHit.userData = { interactive: true, type: 'maneki_cat', label: '摸招財貓開市大吉！' };
    catGroup.add(cBody, cHead, cBib, this.manekiPaw, catHit);
    this.scene.add(catGroup);
    this.registerInteractive(catHit);

    // 3 Retro Glass Snack Jars on counter (x = -0.32, 0.02, 0.36)
    const jarDefs = [
      { id: 'lemon_king', title: '甘草檸檬王', color: 0xd97706, x: -0.32 },
      { id: 'haw_flakes', title: '山楂餅', color: 0xdc2626, x: 0.02 },
      { id: 'rainbow_beans', title: '七彩糖豆', color: 0xec4899, x: 0.36 },
    ];
    const jarGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.35,
      roughness: 0.08,
      clearcoat: 1,
    });
    jarDefs.forEach((jd) => {
      const jg = new THREE.Group();
      jg.position.set(jd.x, 0.98, 1.15);
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.22, 16), jarGlassMat);
      jar.position.y = 0.11;
      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.14, 14),
        new THREE.MeshStandardMaterial({ color: jd.color, roughness: 0.5 }),
      );
      fill.position.y = 0.08;
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.076, 0.036, 16),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 }),
      );
      lid.position.y = 0.235;
      const jHit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.28, 12),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      jHit.position.y = 0.14;
      jHit.userData = { interactive: true, type: 'snack_jar', jarId: jd.id, label: `點擊開罐拎【${jd.title}】` };
      jg.add(jar, fill, lid, jHit);
      this.scene.add(jg);
      this.registerInteractive(jHit);
    });

    // NEW: Glowing Steaming Curry Fishball & Siu Mai Warmer at (0.92, 0.98, 1.25)
    this.fishballWarmer = createFishballWarmer();
    this.fishballWarmer.group.position.set(
      SPATIAL_LAYOUT.fishballWarmer.x,
      SPATIAL_LAYOUT.fishballWarmer.y,
      SPATIAL_LAYOUT.fishballWarmer.z,
    );
    this.scene.add(this.fishballWarmer.group);
    this.fishballWarmer.group.traverse((o) => {
      if (o.userData?.interactive) this.registerInteractive(o);
    });

    // NEW: Chubby Orange Shop Cat "波仔" on Red Plastic Stool at (-1.85, 0, 0.55)
    this.shopCat = createShopCatOnStool();
    this.shopCat.group.position.set(
      SPATIAL_LAYOUT.shopCatStool.x,
      SPATIAL_LAYOUT.shopCatStool.y,
      SPATIAL_LAYOUT.shopCatStool.z,
    );
    this.shopCat.group.rotation.y = 0.55;
    this.scene.add(this.shopCat.group);
    this.shopCat.group.traverse((o) => {
      if (o.userData?.interactive) this.registerInteractive(o);
    });

    // NEW: Red Glass Bottle Return Crate at (-2.48, 0, 1.55)
    this.bottleCrate = createBottleReturnCrate();
    this.bottleCrate.group.position.set(
      SPATIAL_LAYOUT.bottleCrate.x,
      SPATIAL_LAYOUT.bottleCrate.y,
      SPATIAL_LAYOUT.bottleCrate.z,
    );
    this.scene.add(this.bottleCrate.group);
    this.bottleCrate.group.traverse((o) => {
      if (o.userData?.interactive) this.registerInteractive(o);
    });

    // Counter wipeable stains (2 stains for prep)
    const stainCoords = [
      [-0.55, 1.44],
      [0.58, 1.42],
    ];
    stainCoords.forEach(([sx, sz]) => {
      const st = new THREE.Mesh(
        new THREE.CircleGeometry(0.11, 16),
        new THREE.MeshBasicMaterial({ color: 0x78350f, transparent: true, opacity: 0.68, depthWrite: false }),
      );
      st.rotation.x = -Math.PI / 2;
      st.position.set(sx, 0.985, sz);
      const item: StainItem = { mesh: st, active: true };
      st.userData = { interactive: true, type: 'stain', stain: item, label: '點擊抹淨櫃檯汽水漬' };
      this.scene.add(st);
      this.registerInteractive(st);
      this.counterStains.push(item);
    });

    // Floor puddles (for prep & rainy days)
    const puddleCoords: Array<[number, number, string]> = [
      [-0.85, -1.05, '門口雨水腳印'],
      [1.25, -0.55, '貨架前汽水漬'],
      [-1.55, -0.25, '雪櫃底倒汗水'],
    ];
    puddleCoords.forEach(([px, pz, name]) => {
      const pm = new THREE.Mesh(
        new THREE.CircleGeometry(0.32, 20),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, depthWrite: false }),
      );
      pm.rotation.x = -Math.PI / 2;
      pm.position.set(px, 0.015, pz);
      pm.visible = false;
      const pObj: PuddleItem = { mesh: pm, name, active: false };
      pm.userData = { interactive: true, type: 'puddle', puddle: pObj, label: `點擊拖乾【${name}】` };
      this.scene.add(pm);
      this.registerInteractive(pm);
      this.floorPuddles.push(pObj);
    });

    // NEW: Rain Newspaper Doorway Mat (lays flat at doorway during rain/typhoon!)
    this.newspaperMatMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.78),
      new THREE.MeshStandardMaterial({ map: makeNewspaperTexture(), roughness: 0.9 }),
    );
    this.newspaperMatMesh.rotation.x = -Math.PI / 2;
    this.newspaperMatMesh.position.set(
      SPATIAL_LAYOUT.newspaperMat.x,
      SPATIAL_LAYOUT.newspaperMat.y,
      SPATIAL_LAYOUT.newspaperMat.z,
    );
    this.newspaperMatMesh.visible = false;
    this.scene.add(this.newspaperMatMesh);
  }

  private buildFridgeShelfFreezerBox(): void {
    // 1. Illuminated Double-Door 2°C Beverage Fridge at (-3.08, 0, -0.35)
    const fridgeGroup = new THREE.Group();
    fridgeGroup.position.set(SPATIAL_LAYOUT.fridge.x, 0, SPATIAL_LAYOUT.fridge.z);

    const chassisMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.38 });
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.14, metalness: 0.9 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.18,
      roughness: 0.05,
      clearcoat: 1,
      depthWrite: false,
    });

    const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.18, 2.26), chassisMat);
    fBack.position.set(-0.36, 1.09, 0);
    const fGlowBack = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 1.54), innerMat);
    fGlowBack.rotation.y = Math.PI / 2;
    fGlowBack.position.set(-0.3, 1.08, 0);
    const fBot = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.3, 2.26), chassisMat);
    fBot.position.set(0, 0.15, 0);
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.32, 2.26), chassisMat);
    fTop.position.set(0, 2.02, 0);

    [-1.08, 1.08].forEach((sz) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.6, 0.1), chassisMat);
      side.position.set(0, 1.08, sz);
      fridgeGroup.add(side);
    });

    const header = new THREE.Mesh(
      new THREE.PlaneGeometry(2.14, 0.28),
      new THREE.MeshBasicMaterial({ map: makeFridgeHeaderTexture() }),
    );
    header.rotation.y = Math.PI / 2;
    header.position.set(0.415, 2.02, 0);

    const glassDoor = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 1.54), glassMat);
    glassDoor.rotation.y = Math.PI / 2;
    glassDoor.position.set(0.405, 1.08, 0);
    const centerBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.58, 0.055), chromeMat);
    centerBar.position.set(0.415, 1.08, 0);
    [-0.08, 0.08].forEach((hz) => {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.44, 12), chromeMat);
      handle.position.set(0.455, 1.12, hz);
      fridgeGroup.add(handle);
    });

    // Visible chilled drinks lined up on 3 interior shelves!
    const drinkSkus = STOCK_CATALOG.filter((s) => s.isDrink);
    [0.48, 0.96, 1.44].forEach((sy, rIdx) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.025, 2.02), chromeMat);
      sh.position.set(0, sy, 0);
      fridgeGroup.add(sh);
      const sku = drinkSkus[rIdx % drinkSkus.length];
      for (let c = -3; c <= 3; c++) {
        const dMesh = createHKProductMesh(sku);
        dMesh.position.set(0.08, sy + 0.015, c * 0.25);
        fridgeGroup.add(dMesh);
      }
    });

    this.fridgeBeacon = createYellowBeacon();
    this.fridgeBeacon.position.set(0.62, 1.18, 0);
    this.fridgeBeacon.visible = false;

    const fridgeHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 2.22, 2.3),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    fridgeHit.position.set(0.1, 1.1, 0);
    fridgeHit.userData = { interactive: true, type: 'fridge', label: '點擊開啟 2°C 汽水雪櫃拎凍飲' };

    fridgeGroup.add(fBack, fGlowBack, fBot, fTop, header, glassDoor, centerBar, this.fridgeBeacon, fridgeHit);
    this.scene.add(fridgeGroup);
    this.registerInteractive(fridgeHit);

    // 2. Retro Wooden Snack Shelf on Right Wall at (3.15, 0, -0.65)
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(SPATIAL_LAYOUT.snackShelf.x, 0, SPATIAL_LAYOUT.snackShelf.z);
    const shelfWood = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#9a5b32', '#6e3a1b'), roughness: 0.5 });

    const backBoard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 2.32), shelfWood);
    backBoard.position.set(0.28, 1.05, 0);
    shelfGroup.add(backBoard);

    [0.35, 0.88, 1.38, 1.92].forEach((py) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.045, 2.32), shelfWood);
      plank.position.set(0, py, 0);
      plank.receiveShadow = true;
      shelfGroup.add(plank);
    });
    [-1.14, 1.14].forEach((pz) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.1, 0.05), shelfWood);
      side.position.set(0, 1.05, pz);
      shelfGroup.add(side);
    });
    this.scene.add(shelfGroup);

    // 12 Interactive Shelf Slots (2 reachable rows × 6 cols)
    const slotRowsY = [1.405, 0.905];
    const slotColsZ = [-1.58, -1.21, -0.84, -0.47, -0.1, 0.27];
    slotRowsY.forEach((sy) => {
      slotColsZ.forEach((sz) => {
        const padMat = new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.28), padMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(3.04, sy + 0.004, sz);

        const beacon = createYellowBeacon();
        beacon.position.set(3.04, sy + 0.04, sz);
        beacon.visible = false;

        const badgeMat = new THREE.SpriteMaterial({ transparent: true });
        const badgeSprite = new THREE.Sprite(badgeMat);
        badgeSprite.scale.set(0.28, 0.14, 1);
        badgeSprite.position.set(2.96, sy + 0.34, sz);
        badgeSprite.visible = false;

        const hit = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.44, 0.35),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
        );
        hit.position.set(3.04, sy + 0.21, sz);

        const slotObj: ShelfSlot = {
          index: this.shelfSlots.length,
          pos: new THREE.Vector3(3.04, sy + 0.015, sz),
          skuId: null,
          mesh: null,
          padMat,
          beacon,
          badgeSprite,
          hit,
        };
        hit.userData = { interactive: true, type: 'slot', slot: slotObj, label: '點擊操作貨架商品' };
        this.scene.add(pad, beacon, badgeSprite, hit);
        this.registerInteractive(hit);
        this.shelfSlots.push(slotObj);
      });
    });

    // 3. Independent 牛奶公司 Dairy Farm Ice Cream Freezer at (3.08, 0.41, 1.05) — ZERO OVERHEAD OBSTRUCTION!
    const freezerGroup = new THREE.Group();
    freezerGroup.position.set(
      SPATIAL_LAYOUT.iceCreamFreezer.x,
      SPATIAL_LAYOUT.iceCreamFreezer.y,
      SPATIAL_LAYOUT.iceCreamFreezer.z,
    );
    const fBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.82, 0.86),
      new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.28, metalness: 0.12 }),
    );
    fBody.castShadow = true;
    fBody.receiveShadow = true;

    // Front Dairy Farm decal facing left into aisle (-X)
    const dfDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.36),
      new THREE.MeshStandardMaterial({ map: makeDairyFarmTexture(), roughness: 0.35 }),
    );
    dfDecal.rotation.y = -Math.PI / 2;
    dfDecal.position.set(-0.386, 0.02, 0);

    // Frosted sliding glass top lid + chrome handles (completely clear above!)
    const fTopRim = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.04, 0.88),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.3 }),
    );
    fTopRim.position.y = 0.42;
    const fGlassLid = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.78),
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.42,
        roughness: 0.18,
        clearcoat: 1,
      }),
    );
    fGlassLid.rotation.x = -Math.PI / 2;
    fGlassLid.position.y = 0.445;

    const fHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.24, 10),
      chromeMat,
    );
    fHandle.rotation.x = Math.PI / 2;
    fHandle.position.set(-0.18, 0.46, 0);

    const freezerHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.0, 1.0),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    freezerHit.position.y = 0.08;
    freezerHit.userData = { interactive: true, type: 'icecream_freezer', label: '點擊打開【牛奶公司 雪糕櫃】' };
    freezerGroup.add(fBody, dfDecal, fTopRim, fGlassLid, fHandle, freezerHit);
    this.scene.add(freezerGroup);
    this.registerInteractive(freezerHit);

    // Verified Beacon Coordinate: (3.08, 1.04, 1.05)
    this.iceCreamBeacon = createYellowBeacon();
    this.iceCreamBeacon.position.set(
      SPATIAL_LAYOUT.iceCreamBeacon.x,
      SPATIAL_LAYOUT.iceCreamBeacon.y,
      SPATIAL_LAYOUT.iceCreamBeacon.z,
    );
    this.iceCreamBeacon.visible = false;
    this.scene.add(this.iceCreamBeacon);

    // 4. Wholesale Cardboard Delivery Box on floor at (2.08, 0.0, 0.42)
    const boxGroup = new THREE.Group();
    boxGroup.position.set(
      SPATIAL_LAYOUT.cardboardBox.x,
      SPATIAL_LAYOUT.cardboardBox.y,
      SPATIAL_LAYOUT.cardboardBox.z,
    );
    const cbMat = new THREE.MeshStandardMaterial({ color: 0xc29563, roughness: 0.85 });
    const cbBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.44), cbMat);
    cbBody.position.y = 0.18;
    cbBody.castShadow = true;
    cbBody.receiveShadow = true;
    const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.02, 0.2), cbMat);
    flapL.position.set(0, 0.37, -0.26);
    flapL.rotation.x = -0.5;
    const flapR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.02, 0.2), cbMat);
    flapR.position.set(0, 0.37, 0.26);
    flapR.rotation.x = 0.5;

    this.boxBeacon = createYellowBeacon();
    this.boxBeacon.position.set(0, 0.54, 0);

    const boxHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.62, 0.6),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    boxHit.position.y = 0.28;
    boxHit.userData = { interactive: true, type: 'box', label: '點擊從批發貨箱拎懷舊貨品上架' };
    boxGroup.add(cbBody, flapL, flapR, this.boxBeacon, boxHit);
    this.scene.add(boxGroup);
    this.registerInteractive(boxHit);
  }

  private buildUpgrades(): void {
    // 1. Retro CRT TV (on back-left wall behind counter)
    this.tvGroup = new THREE.Group();
    this.tvGroup.position.set(-1.65, 2.32, 3.02);
    this.tvGroup.rotation.y = Math.PI + 0.15;
    const tvShell = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.52, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 }),
    );
    this.tvScreenCtrl = createRetroTvScreenCanvas();
    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.54, 0.4),
      new THREE.MeshBasicMaterial({ map: this.tvScreenCtrl.texture }),
    );
    tvScreen.position.z = 0.224;
    this.tvGroup.add(tvShell, tvScreen);
    this.tvGroup.visible = false;
    this.scene.add(this.tvGroup);

    // 2. Neon "通宵營業" Hanging Sign inside shopfront
    this.neon24hGroup = new THREE.Group();
    this.neon24hGroup.position.set(1.55, 2.48, -2.92);
    const n24 = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.42, 0.08),
      new THREE.MeshBasicMaterial({
        map: makeNeonSignTexture('通宵營業', 'OPEN 24 HOURS', '#facc15', '#ff4d6d', '#1c1028'),
      }),
    );
    this.neon24hGroup.add(n24);
    this.neon24hGroup.visible = false;
    this.scene.add(this.neon24hGroup);

    // 3. Retro Gacha Machine at (-2.12, 0, -2.05)
    this.gachaGroup = new THREE.Group();
    this.gachaGroup.position.set(SPATIAL_LAYOUT.gacha.x, 0, SPATIAL_LAYOUT.gacha.z);
    const gBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.68, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32 }),
    );
    gBase.position.y = 0.34;
    const gGlobe = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.54, 0.4),
      new THREE.MeshPhysicalMaterial({ color: 0xfffdf8, transparent: true, opacity: 0.34, clearcoat: 1 }),
    );
    gGlobe.position.y = 0.96;
    const gCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.1, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }),
    );
    gCap.position.y = 1.28;
    const capCols = [0xf43f5e, 0x3b82f6, 0x22c55e, 0xfacc15, 0xa855f7];
    for (let i = 0; i < 10; i++) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 8),
        new THREE.MeshStandardMaterial({ color: capCols[i % capCols.length], roughness: 0.25 }),
      );
      cap.position.set(((i % 3) - 1) * 0.11, 0.78 + Math.floor(i / 3) * 0.1, ((i % 2) - 0.5) * 0.12);
      this.gachaGroup.add(cap);
    }
    const gHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 1.4, 0.56),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    gHit.position.y = 0.7;
    gHit.userData = { interactive: true, type: 'gacha', label: '點擊清扭蛋機錢箱 & 抽懷舊珍藏！' };
    this.gachaGroup.add(gBase, gGlobe, gCap, gHit);
    this.gachaGroup.visible = false;
    this.scene.add(this.gachaGroup);
    this.registerInteractive(gHit);

    // 4. Classic HK Tear-Paper Raffle Board (撕紙抽獎板) on back-right wall
    this.raffleGroup = new THREE.Group();
    this.raffleGroup.position.set(1.38, 1.72, 3.3);
    this.raffleGroup.rotation.y = Math.PI;
    const rBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.62, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.6 }),
    );
    this.raffleGroup.add(rBoard);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        const ticket = new THREE.Mesh(
          new THREE.PlaneGeometry(0.11, 0.14),
          new THREE.MeshBasicMaterial({ color: (r + c) % 2 === 0 ? 0xfb7185 : 0x7de5c3 }),
        );
        ticket.position.set(-0.26 + c * 0.13, 0.15 - r * 0.16, 0.025);
        this.raffleGroup.add(ticket);
      }
    }
    this.raffleGroup.visible = false;
    this.scene.add(this.raffleGroup);
  }

  private buildAtmosphereAndParticles(): void {
    // Subtle warm sunlit doorway ray tucked to left edge so it never washes out center customer
    const beamGeo = new THREE.ConeGeometry(1.55, 4.4, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe4a8,
      transparent: true,
      opacity: 0.03,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sunBeamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.sunBeamMesh.position.set(-1.65, 2.05, -2.05);
    this.sunBeamMesh.rotation.x = -0.52;
    this.sunBeamMesh.rotation.z = -0.28;
    this.scene.add(this.sunBeamMesh);

    // Floating cozy dust motes inside the tuck shop
    const dustCount = 90;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 6.2;
      dustPos[i * 3 + 1] = 0.5 + Math.random() * 2.6;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 5.8;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xffe8b6,
      size: 0.032,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.scene.add(this.dustPoints);

    // Dynamic exterior Rain & Typhoon Wind-Slanted Streaks
    const rainCount = 340;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 18;
      const ry = Math.random() * 9;
      const rz = -3.4 - Math.random() * 11;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx;
      this.rainPositions[i * 6 + 4] = ry - 0.42;
      this.rainPositions[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55 }),
    );
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  private buildCustomers(): void {
    this.primaryCustomer = createCustomerRig();
    this.primaryCustomer.group.visible = false;
    this.primaryCustomer.group.position.set(0.05, 0, -4.5);
    this.scene.add(this.primaryCustomer.group);

    // Clickable hit box attached to primary customer
    const custHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.65, 0.72),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    custHit.position.y = 0.85;
    custHit.userData = { interactive: true, type: 'customer', label: '點擊同街坊傾計／交貨收錢' };
    this.primaryCustomer.group.add(custHit);
    this.registerInteractive(custHit);

    this.queueCustomer = createCustomerRig();
    this.queueCustomer.group.visible = false;
    this.queueCustomer.group.position.set(0.98, 0, -4.8);
    this.scene.add(this.queueCustomer.group);
  }

  public syncUpgrades(upgrades: ShopUpgrades): void {
    this.tvGroup.visible = upgrades.tv;
    this.neon24hGroup.visible = upgrades.neon;
    this.gachaGroup.visible = upgrades.gacha;
    this.raffleGroup.visible = upgrades.raffle;
    this.fishballWarmer.setUpgraded(upgrades.warmer);
  }

  public updateCalendar(month: number, day: number): void {
    const mat = this.calendarMesh.material as THREE.MeshStandardMaterial;
    if (mat.map) mat.map.dispose();
    mat.map = makeCalendarTexture(month, day);
    mat.needsUpdate = true;
  }

  public placeSkuOnSlot(slot: ShelfSlot, sku: ProductSKU): void {
    if (slot.mesh) {
      this.scene.remove(slot.mesh);
    }
    const mesh = createHKProductMesh(sku);
    mesh.position.copy(slot.pos);
    mesh.rotation.y = -Math.PI / 2;
    this.scene.add(mesh);
    slot.mesh = mesh;
    slot.skuId = sku.id;
  }

  public setHeldMesh(sku: ProductSKU | null): void {
    while (this.handAnchor.children.length > 0) {
      this.handAnchor.remove(this.handAnchor.children[0]);
    }
    if (!sku) return;
    const mesh = createHKProductMesh(sku);
    mesh.scale.setScalar(1.15);
    this.handAnchor.add(mesh);
  }

  public updateShelfStockBadges(inv: InventoryMap): void {
    for (const slot of this.shelfSlots) {
      if (!slot.skuId) {
        slot.badgeSprite.visible = false;
        continue;
      }
      const sku = SKU_BY_ID[slot.skuId];
      if (!sku) continue;
      const qty = sku.isDrink ? (inv[sku.id]?.room ?? 0) : (inv[sku.id]?.qty ?? 0);
      slot.badgeSprite.material.map = getQtyBadgeTexture(qty);
      slot.badgeSprite.material.needsUpdate = true;
      slot.badgeSprite.visible = true;
    }
  }

  public updateSlotHighlights(showEmptyGreen: boolean): void {
    for (const slot of this.shelfSlots) {
      slot.padMat.opacity = showEmptyGreen && !slot.skuId ? 0.55 : 0.0;
    }
  }

  public setNewspaperMat(laid: boolean): void {
    this.newspaperMatLaid = laid;
    this.newspaperMatMesh.visible = laid;
  }

  public updateTimeAndWeatherVisuals(hourFloat: number, weather: WeatherMode): void {
    this.weatherMode = weather;
    this.wallClockCtrl.redraw(hourFloat);

    // Smooth sky & lighting curve: morning (8-11), noon (11-16), golden dusk (16-19), neon night (19-24)
    const isNight = hourFloat >= 19.2 || hourFloat < 6.5;
    const isDusk = hourFloat >= 16.5 && hourFloat < 19.2;
    const isStormy = weather === 'storm' || weather === 'typhoon';

    let skyHex = 0x87c5eb;
    let sunIntensity = 1.05;
    let ambIntensity = 0.65;
    let beamOpacity = 0.028;

    if (isStormy) {
      skyHex = weather === 'typhoon' ? 0x1a2233 : 0x263244;
      sunIntensity = 0.25;
      ambIntensity = 0.45;
      beamOpacity = 0.0;
    } else if (weather === 'rain') {
      skyHex = isNight ? 0x101828 : 0x4b6584;
      sunIntensity = isNight ? 0.1 : 0.45;
      ambIntensity = 0.52;
      beamOpacity = 0.0;
    } else if (isNight) {
      skyHex = 0x10172b;
      sunIntensity = 0.12;
      ambIntensity = 0.44;
      beamOpacity = 0.0;
    } else if (isDusk) {
      skyHex = 0xe78a5b;
      sunIntensity = 0.85;
      ambIntensity = 0.58;
      beamOpacity = 0.04;
    }

    (this.scene.background as THREE.Color).setHex(skyHex);
    (this.scene.fog as THREE.FogExp2).color.setHex(skyHex);
    (this.scene.fog as THREE.FogExp2).density = isStormy ? 0.038 : weather === 'rain' ? 0.026 : 0.011;

    this.sunLight.intensity = sunIntensity;
    this.sunLight.color.setHex(isDusk ? 0xff9e5e : 0xfff3d6);
    this.ambientLight.intensity = ambIntensity + (this.powerOn ? 0.16 : 0);
    this.tungstenLight.intensity = this.powerOn ? 1.85 : 0.9;
    this.midShopLight.intensity = this.powerOn ? 1.15 : 0.55;
    this.fridgeLight.intensity = this.fridgeColdOn ? 1.75 : 0.85;

    const neonBoost = isNight || isStormy ? 1.25 : 0.6;
    this.neonRedLight.intensity = (this.powerOn ? 2.4 : 0.7) * neonBoost;
    this.neonCyanLight.intensity = (this.powerOn ? 2.0 : 0.5) * neonBoost;

    (this.sunBeamMesh.material as THREE.MeshBasicMaterial).opacity = this.shutterClosed ? 0 : beamOpacity;
    this.rainLines.visible = weather !== 'clear';
  }

  public isWalkable(nx: number, nz: number): boolean {
    // Stay inside tuck shop walls
    if (nx < -2.42 || nx > 2.42 || nz < -2.62 || nz > 2.78) return false;
    // Don't walk through counter (x in [-1.52, 1.32], z in [0.85, 1.65])
    if (nx > -1.52 && nx < 1.32 && nz > 0.82 && nz < 1.68) return false;
    // Don't clip into shop cat stool at (-1.85, 0.55)
    if (Math.hypot(nx - SPATIAL_LAYOUT.shopCatStool.x, nz - SPATIAL_LAYOUT.shopCatStool.z) < 0.44) {
      return false;
    }
    return true;
  }

  public resize(w: number, h: number): void {
    const safeH = Math.max(1, h);
    this.camera.aspect = w / safeH;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, safeH);
    if (this.composer) this.composer.setSize(w, safeH);
    if (this.bloomPass) this.bloomPass.setSize(w, safeH);
  }

  public stepAnimations(dt: number, elapsed: number, onThunder?: () => void): void {
    // 1. Roller Shutter smooth open/close
    const targetShutterY = this.shutterClosed ? 1.43 : 3.92;
    this.shutterMesh.position.y += (targetShutterY - this.shutterMesh.position.y) * Math.min(1, dt * 6);

    // 2. Cash Register Drawer smooth pop-out
    const targetDrawerZ = this.registerDrawerOpen ? 0.24 : 0.04;
    this.registerDrawer.position.z += (targetDrawerZ - this.registerDrawer.position.z) * Math.min(1, dt * 10);

    // 3. Maneki-Neko waving paw & Ceiling fan rotation
    this.manekiPaw.rotation.x = Math.sin(elapsed * 4.5) * 0.42;
    this.ceilingFan.rotation.y += dt * (this.powerOn ? 3.2 : 0.4);

    // 4. Fishball warmer steam & Shop Cat Bo Zai breathing/tail
    this.fishballWarmer.animate(elapsed);
    this.shopCat.animate(elapsed);

    // 5. Gently bob active yellow beacons
    [this.fridgeBeacon, this.iceCreamBeacon, this.registerBeacon, this.boxBeacon].forEach((b) => {
      if (b.visible) {
        b.rotation.y = elapsed * 2.4;
      }
    });
    for (const slot of this.shelfSlots) {
      if (slot.beacon.visible) {
        slot.beacon.rotation.y = elapsed * 2.4;
      }
    }

    // 6. Subtle CRT TV animation
    if (this.tvGroup.visible) {
      this.tvScreenCtrl.redraw(this.weatherMode, elapsed);
    }

    // 7. Floating sunlit dust motes
    this.dustPoints.rotation.y = elapsed * 0.03;
    this.dustPoints.position.y = Math.sin(elapsed * 0.6) * 0.08;

    // 8. Passing HK Red Minibus & Taxi outside!
    const trafficSpeed = this.weatherMode === 'typhoon' ? 2.4 : 4.6;
    this.minibus.position.x += dt * trafficSpeed;
    if (this.minibus.position.x > 20) this.minibus.position.x = -20;
    this.taxi.position.x -= dt * (trafficSpeed * 1.15);
    if (this.taxi.position.x < -20) this.taxi.position.x = 20;

    // 9. Rain & Typhoon streaks + occasional lightning flash
    if (this.rainLines.visible) {
      const fallSpeed = this.weatherMode === 'typhoon' ? 16.5 : this.weatherMode === 'storm' ? 13.0 : 8.2;
      const windX = this.weatherMode === 'typhoon' ? 5.2 : this.weatherMode === 'storm' ? 2.2 : 0.45;
      const arr = this.rainPositions;
      const count = arr.length / 6;
      for (let i = 0; i < count; i++) {
        arr[i * 6] += windX * dt;
        arr[i * 6 + 1] -= fallSpeed * dt;
        if (arr[i * 6 + 1] < 0) {
          arr[i * 6] = (Math.random() - 0.5) * 18;
          arr[i * 6 + 1] = 8.5 + Math.random() * 1.5;
        }
        arr[i * 6 + 3] = arr[i * 6] - windX * 0.04;
        arr[i * 6 + 4] = arr[i * 6 + 1] - 0.44;
        arr[i * 6 + 5] = arr[i * 6 + 2];
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;

      if (this.weatherMode === 'storm' || this.weatherMode === 'typhoon') {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = (this.weatherMode === 'typhoon' ? 5 : 9) + Math.random() * 8;
          this.sunLight.intensity = 3.2;
          if (onThunder) onThunder();
        } else if (this.sunLight.intensity > 0.3) {
          this.sunLight.intensity = Math.max(0.25, this.sunLight.intensity - dt * 7);
        }
      }
    }

    // 10. Held item gentle sway
    if (this.handAnchor.children.length > 0) {
      this.handAnchor.position.y = -0.22 + Math.sin(elapsed * 3.8) * 0.012;
    }
  }

  public render(): void {
    if (this.bloomEnabled && this.ensureComposer() && this.composer) {
      try {
        this.composer.render();
        return;
      } catch {
        this.bloomEnabled = false;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }
}

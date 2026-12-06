import type { Group, Mesh, Object3D } from "three";

type MaterialKey = "paper" | "ceramic" | "metal";
type Cleanup = () => void;

type StudyPart = {
  key: MaterialKey;
  group: Group;
  restY: number;
  restRotation: number;
};

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(pointer: fine)");
let pageCleanup: Cleanup | undefined;
let pageKey = "";

const materialCopy: Record<MaterialKey, { index: string; description: string }> = {
  paper: {
    index: "01",
    description:
      "Warm, imperfect, and light. Paper holds the unfinished thought before the system turns it into action.",
  },
  ceramic: {
    index: "02",
    description:
      "Fired, cool, and precise. Ceramic gives a digital control a believable resting weight and response.",
  },
  metal: {
    index: "03",
    description:
      "Machined, dense, and durable. Metal represents the invisible infrastructure that keeps an experience steady.",
  },
};

const createNoiseTexture = (kind: "paper" | "metal") => {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;

  context.fillStyle = kind === "paper" ? "#8a8a8a" : "#a2a2a2";
  context.fillRect(0, 0, size, size);

  let seed = kind === "paper" ? 17 : 41;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let index = 0; index < (kind === "paper" ? 1250 : 620); index += 1) {
    const alpha = kind === "paper" ? 0.04 + random() * 0.16 : 0.02 + random() * 0.1;
    context.strokeStyle = `rgba(${kind === "paper" ? "255,255,255" : "60,60,60"},${alpha})`;
    context.lineWidth = kind === "paper" ? 0.4 + random() : 0.35;
    context.beginPath();
    const y = random() * size;
    context.moveTo(0, y);
    context.lineTo(size, y + (random() - 0.5) * 1.2);
    context.stroke();
  }

  return canvas;
};

const disposeObject = (object: Object3D) => {
  object.traverse((child) => {
    const mesh = child as Mesh;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.filter(Boolean).forEach((material) => material.dispose());
  });
};

const bindMaterialTabs = (
  stage: HTMLElement,
  signal: AbortSignal,
  onChange: (material: MaterialKey) => void,
) => {
  const tabs = Array.from(
    stage.querySelectorAll<HTMLButtonElement>("[data-material-target]"),
  );
  const readoutIndex = stage.querySelector<HTMLElement>("[data-material-readout-index]");
  const readoutDescription = stage.querySelector<HTMLElement>(
    "[data-material-readout-description]",
  );

  const activate = (material: MaterialKey) => {
    tabs.forEach((tab) => {
      const selected = tab.dataset.materialTarget === material;
      tab.setAttribute("aria-checked", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });

    if (readoutIndex) readoutIndex.textContent = materialCopy[material].index;
    if (readoutDescription) readoutDescription.textContent = materialCopy[material].description;
    onChange(material);
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener(
      "click",
      () => activate(tab.dataset.materialTarget as MaterialKey),
      { signal },
    );

    tab.addEventListener(
      "keydown",
      (event) => {
        const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
        if (!keys.includes(event.key)) return;
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        const nextIndex =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? tabs.length - 1
              : (index + direction + tabs.length) % tabs.length;
        tabs[nextIndex]?.focus();
        const nextMaterial = tabs[nextIndex]?.dataset.materialTarget as MaterialKey | undefined;
        if (nextMaterial) activate(nextMaterial);
      },
      { signal },
    );
  });

  return () => activate("paper");
};

const startThreeStudy = async (
  stage: HTMLElement,
  signal: AbortSignal,
): Promise<{
  cleanup: Cleanup;
  setActiveMaterial: (material: MaterialKey) => void;
}> => {
  const canvas = stage.querySelector<HTMLCanvasElement>("[data-material-canvas]");
  const stageShell = canvas?.parentElement;
  if (!canvas || !stageShell) {
    return { cleanup: () => undefined, setActiveMaterial: () => undefined };
  }

  const [THREE, roundedBoxModule, roomEnvironmentModule] = await Promise.all([
    import("three"),
    import("three/addons/geometries/RoundedBoxGeometry.js"),
    import("three/addons/environments/RoomEnvironment.js"),
  ]);

  if (signal.aborted) {
    return { cleanup: () => undefined, setActiveMaterial: () => undefined };
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, stage.clientWidth < 640 ? 1.25 : 1.7));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(29, 1, 0.1, 50);
  camera.position.set(0, 0.1, 8.8);
  camera.lookAt(0, -0.02, 0);

  const room = new roomEnvironmentModule.RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;

  const group = new THREE.Group();
  group.position.y = 0.08;
  scene.add(group);

  const paperCanvas = createNoiseTexture("paper");
  const metalCanvas = createNoiseTexture("metal");
  const paperTexture = paperCanvas ? new THREE.CanvasTexture(paperCanvas) : null;
  const metalTexture = metalCanvas ? new THREE.CanvasTexture(metalCanvas) : null;

  if (paperTexture) {
    paperTexture.wrapS = paperTexture.wrapT = THREE.RepeatWrapping;
    paperTexture.repeat.set(1.4, 2.2);
    paperTexture.colorSpace = THREE.NoColorSpace;
    paperTexture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }

  if (metalTexture) {
    metalTexture.wrapS = metalTexture.wrapT = THREE.RepeatWrapping;
    metalTexture.repeat.set(3, 1);
    metalTexture.colorSpace = THREE.NoColorSpace;
    metalTexture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }

  const paperMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xe6dccd,
    roughness: 0.93,
    metalness: 0,
    clearcoat: 0,
    bumpMap: paperTexture ?? undefined,
    bumpScale: 0.016,
  });
  const paperEdgeMaterial = new THREE.MeshStandardMaterial({
    color: 0xd6c9b6,
    roughness: 0.96,
    metalness: 0,
  });
  const ceramicMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xd8d5cd,
    roughness: 0.22,
    metalness: 0,
    clearcoat: 0.72,
    clearcoatRoughness: 0.2,
    sheen: 0.28,
    sheenColor: new THREE.Color(0xffffff),
  });
  const ceramicInsetMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf5f1e8,
    roughness: 0.34,
    metalness: 0,
    clearcoat: 0.26,
  });
  const metalMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x716b61,
    roughness: 0.32,
    metalness: 0.86,
    roughnessMap: metalTexture ?? undefined,
    envMapIntensity: 1.15,
  });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: 0xe47742,
    roughness: 0.42,
    metalness: 0.08,
  });
  const plinthMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8cebd,
    roughness: 0.96,
    metalness: 0,
  });

  const plinth = new THREE.Mesh(
    new roundedBoxModule.RoundedBoxGeometry(7.3, 0.16, 2.8, 5, 0.08),
    plinthMaterial,
  );
  plinth.position.y = -1.52;
  plinth.receiveShadow = true;
  group.add(plinth);

  const paperGroup = new THREE.Group();
  paperGroup.position.set(-2.25, -0.13, -0.15);
  paperGroup.rotation.y = 0.11;
  group.add(paperGroup);

  for (let index = 0; index < 4; index += 1) {
    const sheet = new THREE.Mesh(
      new roundedBoxModule.RoundedBoxGeometry(2.05, 2.55, 0.045, 4, 0.035),
      index === 3 ? paperMaterial : paperEdgeMaterial,
    );
    sheet.position.set(index * 0.025, index * 0.045, -index * 0.065);
    sheet.rotation.z = -0.055 + index * 0.025;
    sheet.rotation.x = index * 0.008;
    sheet.castShadow = true;
    sheet.receiveShadow = true;
    paperGroup.add(sheet);
  }

  const ceramicGroup = new THREE.Group();
  ceramicGroup.position.set(0.15, -0.34, 0.08);
  ceramicGroup.rotation.y = -0.06;
  group.add(ceramicGroup);

  const ceramicBody = new THREE.Mesh(
    new roundedBoxModule.RoundedBoxGeometry(1.62, 2.16, 0.62, 7, 0.24),
    ceramicMaterial,
  );
  ceramicBody.castShadow = true;
  ceramicBody.receiveShadow = true;
  ceramicGroup.add(ceramicBody);

  const ceramicInset = new THREE.Mesh(
    new roundedBoxModule.RoundedBoxGeometry(0.82, 0.3, 0.1, 5, 0.12),
    ceramicInsetMaterial,
  );
  ceramicInset.position.set(0, -0.42, 0.35);
  ceramicInset.castShadow = true;
  ceramicGroup.add(ceramicInset);

  const metalGroup = new THREE.Group();
  metalGroup.position.set(2.3, -0.69, 0.14);
  metalGroup.rotation.y = -0.04;
  group.add(metalGroup);

  const metalDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.82, 0.82, 0.52, 72),
    metalMaterial,
  );
  metalDisc.rotation.x = Math.PI / 2;
  metalDisc.castShadow = true;
  metalDisc.receiveShadow = true;
  metalGroup.add(metalDisc);

  const metalRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.025, 12, 72), accentMaterial);
  metalRing.position.z = 0.28;
  metalRing.castShadow = true;
  metalGroup.add(metalRing);

  const threadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.25, -0.78, 0.58),
    new THREE.Vector3(-2.4, -0.43, 0.72),
    new THREE.Vector3(-1.25, -0.86, 0.84),
    new THREE.Vector3(-0.15, -0.5, 0.92),
    new THREE.Vector3(1.15, -0.95, 0.86),
    new THREE.Vector3(2.15, -0.5, 0.78),
    new THREE.Vector3(3.04, -0.88, 0.62),
  ]);
  const thread = new THREE.Mesh(new THREE.TubeGeometry(threadCurve, 88, 0.026, 8, false), accentMaterial);
  thread.castShadow = true;
  group.add(thread);

  const keyLight = new THREE.DirectionalLight(0xffebc9, 3.3);
  keyLight.position.set(-4.2, 4.6, 6);
  keyLight.castShadow = true;
  const shadowMapSize = stage.clientWidth < 640 ? 512 : 1024;
  keyLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  keyLight.shadow.camera.left = -5;
  keyLight.shadow.camera.right = 5;
  keyLight.shadow.camera.top = 5;
  keyLight.shadow.camera.bottom = -5;
  keyLight.shadow.bias = -0.0003;
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0xc8d7c3, 14, 12, 2);
  rimLight.position.set(4.4, 1.2, 4);
  scene.add(rimLight);
  scene.add(new THREE.HemisphereLight(0xfff8e9, 0x45463e, 1.1));

  const parts: StudyPart[] = [
    { key: "paper", group: paperGroup, restY: -0.13, restRotation: 0 },
    { key: "ceramic", group: ceramicGroup, restY: -0.34, restRotation: 0 },
    { key: "metal", group: metalGroup, restY: -0.69, restRotation: 0 },
  ];

  let activeMaterial: MaterialKey = "paper";
  let inView = true;
  let frame = 0;
  let lastFrame = 0;
  let targetX = 0;
  let targetY = 0;
  let pointerX = 0;
  let pointerY = 0;

  const resize = () => {
    const width = Math.max(1, stageShell.clientWidth);
    const height = Math.max(1, stageShell.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderStatic();
  };

  const updatePartStates = (immediate = false) => {
    let moving = false;

    parts.forEach((part) => {
      const focused = part.key === activeMaterial;
      const targetY = part.restY + (focused ? 0.12 : 0);
      const targetRotation = part.restRotation + (focused ? -0.018 : 0);
      const yDelta = targetY - part.group.position.y;
      const rotationDelta = targetRotation - part.group.rotation.z;
      part.group.position.y += immediate ? yDelta : yDelta * 0.13;
      part.group.rotation.z += immediate ? rotationDelta : rotationDelta * 0.13;
      moving ||= Math.abs(yDelta) > 0.001 || Math.abs(rotationDelta) > 0.001;
    });

    return moving;
  };

  const renderScene = () => {
    const xDelta = targetX - pointerX;
    const yDelta = targetY - pointerY;
    pointerX += (targetX - pointerX) * 0.08;
    pointerY += (targetY - pointerY) * 0.08;
    group.rotation.y = pointerX * 0.085;
    group.rotation.x = -pointerY * 0.055;
    keyLight.position.x = -4.2 + pointerX * 1.5;
    keyLight.position.y = 4.6 - pointerY * 1.2;
    const partsMoving = updatePartStates();
    renderer.render(scene, camera);
    return Math.abs(xDelta) > 0.001 || Math.abs(yDelta) > 0.001 || partsMoving;
  };

  const renderStatic = () => {
    updatePartStates(true);
    renderer.render(scene, camera);
  };

  const tick = (time: number) => {
    frame = 0;
    if (!inView || reducedMotion.matches) return;
    if (time - lastFrame < 1000 / 30) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    lastFrame = time;
    if (renderScene()) frame = window.requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (frame || reducedMotion.matches || !finePointer.matches || !inView) return;
    lastFrame = performance.now();
    frame = window.requestAnimationFrame(tick);
  };

  const stopLoop = () => {
    if (!frame) return;
    window.cancelAnimationFrame(frame);
    frame = 0;
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stageShell);
  const intersectionObserver = new IntersectionObserver(
    ([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      if (!inView) stopLoop();
      else resize();
    },
    { rootMargin: "20% 0px" },
  );
  intersectionObserver.observe(stage);

  stageShell.addEventListener(
    "pointermove",
    (event) => {
      if (reducedMotion.matches) return;
      const rect = stageShell.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      startLoop();
    },
    { signal },
  );
  stageShell.addEventListener(
    "pointerleave",
    () => {
      targetX = 0;
      targetY = 0;
      startLoop();
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      stage.dataset.threeState = "fallback";
      stopLoop();
    },
    { signal },
  );

  const handleMotionPreference = () => {
    if (reducedMotion.matches) {
      stopLoop();
      pointerX = 0;
      pointerY = 0;
      group.rotation.set(0, 0, 0);
      renderStatic();
    } else if (inView) {
      startLoop();
    }
  };
  reducedMotion.addEventListener("change", handleMotionPreference, { signal });

  resize();

  const cleanup = () => {
    stopLoop();
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    disposeObject(group);
    paperTexture?.dispose();
    metalTexture?.dispose();
    environment.dispose();
    pmrem.dispose();
    room.dispose?.();
    renderer.dispose();
    renderer.forceContextLoss();
  };

  const setActiveMaterial = (material: MaterialKey) => {
    activeMaterial = material;
    if (!finePointer.matches || reducedMotion.matches || !inView) renderStatic();
    else startLoop();
  };

  return { cleanup, setActiveMaterial };
};

const setupMaterialStudy = () => {
  pageCleanup?.();
  pageCleanup = undefined;

  const stage = document.querySelector<HTMLElement>("[data-material-study]");
  if (!stage) return;

  const controller = new AbortController();
  let threeCleanup: Cleanup | undefined;
  let setActiveMaterial: ((material: MaterialKey) => void) | undefined;
  let activeMaterial: MaterialKey = "paper";
  let loadObserver: IntersectionObserver | undefined;

  const activate = bindMaterialTabs(stage, controller.signal, (material) => {
    activeMaterial = material;
    setActiveMaterial?.(material);
  });
  activate();

  const loadStudy = () => {
    if (stage.dataset.threeState === "loading" || stage.dataset.threeState === "ready") return;
    stage.dataset.threeState = "loading";

    void startThreeStudy(stage, controller.signal)
      .then((handle) => {
        if (controller.signal.aborted) {
          handle.cleanup();
          return;
        }

        threeCleanup = handle.cleanup;
        setActiveMaterial = handle.setActiveMaterial;
        handle.setActiveMaterial(activeMaterial);
        stage.dataset.threeState = "ready";
      })
      .catch(() => {
        stage.dataset.threeState = "fallback";
      });
  };

  if ("IntersectionObserver" in window) {
    stage.dataset.threeState = "idle";
    loadObserver = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        loadObserver?.disconnect();
        loadObserver = undefined;
        loadStudy();
      },
      { rootMargin: "35% 0px" },
    );
    loadObserver.observe(stage);
  } else {
    loadStudy();
  }

  pageCleanup = () => {
    controller.abort();
    loadObserver?.disconnect();
    loadObserver = undefined;
    threeCleanup?.();
    setActiveMaterial = undefined;
    stage.removeAttribute("data-three-state");
  };
};

const setupForCurrentPage = () => {
  const nextKey = window.location.pathname;
  if (nextKey === pageKey) return;
  pageKey = nextKey;
  setupMaterialStudy();
};

document.addEventListener("astro:page-load", setupForCurrentPage);
document.addEventListener("astro:before-swap", () => {
  pageCleanup?.();
  pageCleanup = undefined;
  pageKey = "";
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", setupForCurrentPage, { once: true });
} else {
  setupForCurrentPage();
}

import { useEffect, useMemo, useRef } from "react";
import { Canvas, events as createPointerEvents, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GPUComputationRenderer } from "three/addons/misc/GPUComputationRenderer.js";
import {
  DARK_POOL_LIGHT,
  DARK_POOL_RENDERER_OPTIONS,
  DARK_POOL_WATER,
  getDarkPoolPointerStroke,
  supportsDarkPoolWebGL,
} from "../darkPoolRuntime.js";
import {
  JOURNEY_CAMERA,
  ROCKET_PHASE,
  getJourneyCameraPose,
  getLetterboxFov,
} from "../rocketJourney.js";
import JourneySky from "./JourneySky.jsx";
import NightPond from "./NightPond.jsx";
import RocketLaunchSite from "./RocketLaunchSite.jsx";
import RocketReflection from "./RocketReflection.jsx";
import SpaceScene from "./SpaceScene.jsx";

const NIGHT_POND_SKY = "#0a1628";

const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;
const smoothstep = THREE.MathUtils.smoothstep;

const waterComputeShader = `
  uniform vec2 uStrokeStartUv;
  uniform vec2 uStrokeEndUv;
  uniform vec2 uStrokeDirection;
  uniform float uStrokeStrength;
  uniform float uStrokeRadius;
  uniform float uReset;

  float compactKernel(vec2 delta, float radius) {
    float normalizedDistance = length(delta) / max(radius, 0.0001);
    float weight = max(0.0, 1.0 - normalizedDistance * normalizedDistance);
    return weight * weight;
  }

  void main() {
    vec2 cellSize = 1.0 / resolution.xy;
    vec2 uv = gl_FragCoord.xy * cellSize;
    if (uReset > 0.5) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    vec4 waterState = texture2D(textureWater, uv);
    float height = waterState.r;
    float velocity = waterState.g;

    float left = texture2D(
      textureWater,
      clamp(uv - vec2(cellSize.x, 0.0), vec2(0.0), vec2(1.0))
    ).r;
    float right = texture2D(
      textureWater,
      clamp(uv + vec2(cellSize.x, 0.0), vec2(0.0), vec2(1.0))
    ).r;
    float down = texture2D(
      textureWater,
      clamp(uv - vec2(0.0, cellSize.y), vec2(0.0), vec2(1.0))
    ).r;
    float up = texture2D(
      textureWater,
      clamp(uv + vec2(0.0, cellSize.y), vec2(0.0), vec2(1.0))
    ).r;

    float laplacian = left + right + down + up - 4.0 * height;
    velocity += laplacian * ${DARK_POOL_WATER.waveStiffness.toFixed(6)};

    if (uStrokeStrength > 0.0) {
      float safeRadius = max(uStrokeRadius, 0.0001);
      vec2 segment = uStrokeEndUv - uStrokeStartUv;
      float segmentLengthSquared = max(dot(segment, segment), 0.0000001);
      float segmentProgress = clamp(
        dot(uv - uStrokeStartUv, segment) / segmentLengthSquared,
        0.0,
        1.0
      );
      vec2 closestPoint = uStrokeStartUv + segment * segmentProgress;
      vec2 radialDelta = uv - closestPoint;
      vec2 perpendicular = vec2(-uStrokeDirection.y, uStrokeDirection.x);
      float lateral = dot(radialDelta, perpendicular) / safeRadius;
      float radial = length(radialDelta) / safeRadius;
      float capsule = 1.0 - smoothstep(0.62, 1.0, radial);
      float centerChannel =
        1.0 - smoothstep(0.0, 0.38, abs(lateral));
      float sideRidges =
        smoothstep(0.22, 0.55, abs(lateral)) *
        (1.0 - smoothstep(0.55, 0.92, abs(lateral)));

      vec2 bowCenter = uStrokeEndUv + uStrokeDirection * safeRadius * 0.38;
      vec2 wakeCenter = uStrokeEndUv - uStrokeDirection * safeRadius * 0.58;
      float bow = compactKernel(uv - bowCenter, safeRadius * 0.82);
      float wake = compactKernel(uv - wakeCenter, safeRadius);
      float sweptWake =
        capsule * (sideRidges * 0.52 - centerChannel * 0.2);
      float directionalImpulse = sweptWake + bow * 0.78 - wake * 0.3;
      velocity += directionalImpulse * uStrokeStrength;
    }

    float edgeDistance = min(
      min(uv.x, 1.0 - uv.x),
      min(uv.y, 1.0 - uv.y)
    );
    float boundary = smoothstep(0.0, 0.055, edgeDistance);
    velocity *=
      ${DARK_POOL_WATER.velocityDamping.toFixed(6)} *
      mix(0.72, 1.0, boundary);
    velocity = clamp(
      velocity,
      -${DARK_POOL_WATER.maximumVelocity.toFixed(6)},
      ${DARK_POOL_WATER.maximumVelocity.toFixed(6)}
    );
    height += velocity;
    height *=
      ${DARK_POOL_WATER.heightDamping.toFixed(6)} *
      mix(0.9, 1.0, boundary);
    height = clamp(
      height,
      -${DARK_POOL_WATER.maximumHeight.toFixed(6)},
      ${DARK_POOL_WATER.maximumHeight.toFixed(6)}
    );

    gl_FragColor = vec4(height, velocity, 0.0, 1.0);
  }
`;

const waterVertexShader = `
  uniform sampler2D uWaterState;
  uniform vec2 uTexelSize;
  uniform float uDisplacementScale;
  uniform float uNormalScale;
  varying vec2 vUv;
  varying float vHeight;
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;

  float readHeightSmooth(vec2 sampleUv) {
    vec2 textureSize = 1.0 / uTexelSize;
    vec2 gridPosition =
      clamp(sampleUv, vec2(0.0), vec2(1.0)) * textureSize - 0.5;
    vec2 baseIndex = floor(gridPosition);
    vec2 blend = fract(gridPosition);
    vec2 maximumIndex = textureSize - 1.0;
    vec2 index00 = clamp(baseIndex, vec2(0.0), maximumIndex);
    vec2 index10 = clamp(
      baseIndex + vec2(1.0, 0.0),
      vec2(0.0),
      maximumIndex
    );
    vec2 index01 = clamp(
      baseIndex + vec2(0.0, 1.0),
      vec2(0.0),
      maximumIndex
    );
    vec2 index11 = clamp(baseIndex + 1.0, vec2(0.0), maximumIndex);
    float height00 = texture2D(
      uWaterState,
      (index00 + 0.5) * uTexelSize
    ).r;
    float height10 = texture2D(
      uWaterState,
      (index10 + 0.5) * uTexelSize
    ).r;
    float height01 = texture2D(
      uWaterState,
      (index01 + 0.5) * uTexelSize
    ).r;
    float height11 = texture2D(
      uWaterState,
      (index11 + 0.5) * uTexelSize
    ).r;
    return mix(
      mix(height00, height10, blend.x),
      mix(height01, height11, blend.x),
      blend.y
    );
  }

  void main() {
    vUv = uv;
    float height = readHeightSmooth(uv);
    float left = readHeightSmooth(uv - vec2(uTexelSize.x, 0.0));
    float right = readHeightSmooth(uv + vec2(uTexelSize.x, 0.0));
    float down = readHeightSmooth(uv - vec2(0.0, uTexelSize.y));
    float up = readHeightSmooth(uv + vec2(0.0, uTexelSize.y));

    vHeight = height;
    vec3 waterNormal = normalize(
      vec3(
        (left - right) * uNormalScale,
        (down - up) * uNormalScale,
        1.0
      )
    );

    vec3 displaced = position;
    displaced.z += height * uDisplacementScale;
    vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * waterNormal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const waterFragmentShader = `
  uniform float uCue;
  uniform float uIntent;
  uniform vec3 uCursorLightColor;
  uniform vec3 uCursorLightPosition;
  uniform vec3 uCursorSurfacePosition;
  uniform float uCursorLightStrength;
  varying vec2 vUv;
  varying float vHeight;
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;

  float waterFresnel(float normalDotView) {
    float reflectanceAtNormalIncidence =
      ${DARK_POOL_LIGHT.fresnelF0.toFixed(6)};
    return reflectanceAtNormalIncidence +
      (1.0 - reflectanceAtNormalIncidence) *
      pow(clamp(1.0 - normalDotView, 0.0, 1.0), 5.0);
  }

  void main() {
    vec2 centered = vUv - 0.5;
    float centerField = exp(-34.0 * dot(centered, centered));
    float radius = length(centered);
    vec3 normal = normalize(vWorldNormal);
    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
    vec3 keyDirection = normalize(vec3(-0.24, 0.91, 0.35));
    float keyLight = max(dot(normal, keyDirection), 0.0);
    float slope = clamp(length(normal.xz), 0.0, 1.0);

    vec3 pelagic = vec3(0.008, 0.043, 0.052);
    vec3 deepWater = vec3(0.027, 0.125, 0.137);
    vec3 sonar = vec3(0.416, 0.776, 0.733);
    float waveSignal = clamp(abs(vHeight) * 30.0 + slope * 0.8, 0.0, 1.0);
    float depthMix = clamp(0.34 + vHeight * 1.5, 0.24, 0.46);
    vec3 color = mix(pelagic, deepWater, depthMix);
    color *= 0.7 + keyLight * 0.28;
    color += sonar * waveSignal * 0.24;
    color += sonar * centerField * (uCue * 0.09 + uIntent * 0.1);

    float normalDotView = max(dot(normal, viewDirection), 0.0);
    float contactDistance = length(
      vWorldPosition.xz - uCursorSurfacePosition.xz
    );
    float contactShadow = 1.0 - smoothstep(
      ${(
        DARK_POOL_LIGHT.contactShadowRadius * 0.24
      ).toFixed(6)},
      ${DARK_POOL_LIGHT.contactShadowRadius.toFixed(6)},
      contactDistance
    );
    color *= 1.0 -
      contactShadow *
      uCursorLightStrength *
      ${DARK_POOL_LIGHT.contactShadowStrength.toFixed(6)};

    vec3 reflectionRay = normalize(reflect(-viewDirection, normal));
    vec3 pearlOffset = uCursorLightPosition - vWorldPosition;
    float reflectionForward = dot(pearlOffset, reflectionRay);
    vec3 reflectionClosestOffset =
      pearlOffset - reflectionRay * max(reflectionForward, 0.0);
    float reflectionDistance = length(reflectionClosestOffset);
    float reflectionCore = 1.0 - smoothstep(
      ${(
        DARK_POOL_LIGHT.pearlRadius * 0.4
      ).toFixed(6)},
      ${(
        DARK_POOL_LIGHT.pearlRadius * 1.55
      ).toFixed(6)},
      reflectionDistance
    );
    float reflectionHalo = 1.0 - smoothstep(
      ${DARK_POOL_LIGHT.pearlRadius.toFixed(6)},
      ${DARK_POOL_LIGHT.reflectionRadius.toFixed(6)},
      reflectionDistance
    );
    float reflectionMask =
      step(0.0, reflectionForward) *
      (reflectionCore * 0.42 + reflectionHalo * 0.58);
    float reflectionVisibility = 0.44 + waterFresnel(normalDotView) * 2.2;
    color +=
      uCursorLightColor *
      reflectionMask *
      reflectionVisibility *
      uCursorLightStrength *
      ${DARK_POOL_LIGHT.reflectionStrength.toFixed(6)};

    float grazingFresnel = pow(clamp(1.0 - normalDotView, 0.0, 1.0), 5.0);
    color +=
      mix(deepWater, sonar, 0.28) *
      grazingFresnel *
      (0.025 + waveSignal * 0.035);

    float vignette = 1.0 - smoothstep(0.2, 0.72, radius);
    color *= 0.56 + vignette * 0.44;
    gl_FragColor = vec4(color, 1.0);
  }
`;


// Hidden sets (the space set rests at the origin, over the pond's rocket
// reflection) must not catch the pointer: ignore hits on anything that is
// not shown.
function isShown(object) {
  for (let node = object; node; node = node.parent) {
    if (!node.visible) {
      return false;
    }
  }
  return true;
}

function visibleOnlyEvents(store) {
  return {
    ...createPointerEvents(store),
    filter: (intersections) => intersections.filter(({ object }) => isShown(object)),
  };
}

function createPearlHaloTexture() {
  const canvas = globalThis.document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(239, 255, 251, 0.92)");
  gradient.addColorStop(0.18, "rgba(174, 236, 225, 0.46)");
  gradient.addColorStop(0.48, "rgba(106, 198, 187, 0.16)");
  gradient.addColorStop(1, "rgba(106, 198, 187, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function dampVector3(current, target, smoothing, delta) {
  current.x = damp(current.x, target.x, smoothing, delta);
  current.y = damp(current.y, target.y, smoothing, delta);
  current.z = damp(current.z, target.z, smoothing, delta);
}

function createRuntimeState() {
  return {
    pointerX: 0,
    pointerY: 0,
    pointerTargetX: 0,
    pointerTargetY: 0,
    pointerInputActive: 0,
    pointerEventSequence: 0,
    pointerEventTime: 0,
    waterResetSequence: 0,
    response: 0,
    lightProximity: 0,
  };
}

function createCursorLightState() {
  const restingPosition = new THREE.Vector3(
    0,
    DARK_POOL_WATER.surfaceY + DARK_POOL_LIGHT.surfaceOffset,
    0,
  );
  const restingSurfacePosition = new THREE.Vector3(
    0,
    DARK_POOL_WATER.surfaceY,
    0,
  );

  return {
    currentPosition: restingPosition.clone(),
    targetPosition: restingPosition,
    currentSurfacePosition: restingSurfacePosition.clone(),
    targetSurfacePosition: restingSurfacePosition,
    strength: 0,
    hasSurfaceTarget: false,
  };
}

function SceneBridge({ invalidateRef, onReady, onRuntimeFailure }) {
  const invalidate = useThree((state) => state.invalidate);
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const canvas = gl.domElement;
    const handleContextLost = (event) => {
      event.preventDefault();
      onRuntimeFailure(new Error("Dark Pool WebGL context was lost."));
    };

    invalidateRef.current = invalidate;
    canvas.addEventListener("webglcontextlost", handleContextLost, false);
    onReady();
    invalidate();

    return () => {
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      if (invalidateRef.current === invalidate) {
        invalidateRef.current = null;
      }
    };
  }, [gl, invalidate, invalidateRef, onReady, onRuntimeFailure]);

  return null;
}

function RuntimeController({ motionRef, runtimeRef }) {
  const invalidate = useThree((state) => state.invalidate);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const motion = motionRef.current;
    const runtime = runtimeRef.current;
    // The firefly hive follows the pointer only while the pond is the scene.
    const targetResponse =
      motion.phase === ROCKET_PHASE.POND ? motion.pointerActive : 0;

    runtime.pointerTargetX = motion.pointerX;
    runtime.pointerTargetY = motion.pointerY;
    runtime.pointerInputActive = targetResponse;
    runtime.pointerEventSequence = motion.pointerEventSequence;
    runtime.pointerEventTime = motion.pointerEventTime;
    runtime.frogFacing = motion.frogFacing;
    runtime.frogCroakSequence = motion.frogCroakSequence;

    runtime.pointerX = damp(runtime.pointerX, motion.pointerX, 5.8, delta);
    runtime.pointerY = damp(runtime.pointerY, motion.pointerY, 5.8, delta);
    runtime.response = damp(runtime.response, targetResponse, 4.2, delta);

    if (Math.abs(runtime.response - targetResponse) > 0.0005) {
      invalidate();
    }
  }, -2);

  return null;
}

function WaterSurface({
  cursorLightRef,
  runtimeRef,
  onRuntimeFailure,
  sceneRetired,
}) {
  const materialRef = useRef(null);
  const computeRef = useRef(null);
  const activityRef = useRef({
    accumulator: 0,
    hasPointerSample: false,
    lastPointerSequence: 0,
    lastResetSequence: 0,
    previousPointerTime: 0,
    previousPointerUv: new THREE.Vector2(),
    remainingSteps: 0,
  });
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const fallbackTexture = useMemo(() => {
    const texture = new THREE.DataTexture(
      new Uint8Array([0, 0, 0, 255]),
      1,
      1,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
    );
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
    return texture;
  }, []);
  const raycastState = useMemo(
    () => ({
      intersection: new THREE.Vector3(),
      pearlIntersection: new THREE.Vector3(),
      pointerNdc: new THREE.Vector2(),
      pointerUv: new THREE.Vector2(),
      raycaster: new THREE.Raycaster(),
      strokeEndUv: new THREE.Vector2(0.5, 0.5),
      strokeStartUv: new THREE.Vector2(0.5, 0.5),
      waterPlane: new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        -DARK_POOL_WATER.surfaceY,
      ),
      pearlPlane: new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        -(DARK_POOL_WATER.surfaceY + DARK_POOL_LIGHT.surfaceOffset),
      ),
    }),
    [],
  );
  const uniforms = useMemo(
    () => ({
      uWaterState: { value: fallbackTexture },
      uTexelSize: {
        value: new THREE.Vector2(
          1 / DARK_POOL_WATER.simulationResolution,
          1 / DARK_POOL_WATER.simulationResolution,
        ),
      },
      uDisplacementScale: { value: 0.9 },
      uNormalScale: { value: 48 },
      uCue: { value: 0 },
      uIntent: { value: 0 },
      uCursorLightColor: {
        value: new THREE.Color(DARK_POOL_LIGHT.color),
      },
      uCursorLightPosition: {
        value: cursorLightRef.current.currentPosition,
      },
      uCursorSurfacePosition: {
        value: cursorLightRef.current.currentSurfacePosition,
      },
      uCursorLightStrength: { value: 0 },
    }),
    [cursorLightRef, fallbackTexture],
  );

  useEffect(() => () => fallbackTexture.dispose(), [fallbackTexture]);

  useEffect(() => {
    let gpuCompute = null;

    try {
      if (
        !gl.capabilities.isWebGL2 ||
        !gl.extensions.has("EXT_color_buffer_float")
      ) {
        throw new Error(
          "Dark Pool water requires renderable floating-point textures.",
        );
      }

      gpuCompute = new GPUComputationRenderer(
        DARK_POOL_WATER.simulationResolution,
        DARK_POOL_WATER.simulationResolution,
        gl,
      );
      gpuCompute.setDataType(THREE.FloatType);

      const initialWaterState = gpuCompute.createTexture();
      const initialData = initialWaterState.image.data;
      for (let index = 3; index < initialData.length; index += 4) {
        initialData[index] = 1;
      }

      const waterVariable = gpuCompute.addVariable(
        "textureWater",
        waterComputeShader,
        initialWaterState,
      );
      gpuCompute.setVariableDependencies(waterVariable, [waterVariable]);

      const computeUniforms = waterVariable.material.uniforms;
      computeUniforms.uStrokeStartUv = {
        value: new THREE.Vector2(0.5, 0.5),
      };
      computeUniforms.uStrokeEndUv = {
        value: new THREE.Vector2(0.5, 0.5),
      };
      computeUniforms.uStrokeDirection = {
        value: new THREE.Vector2(1, 0),
      };
      computeUniforms.uStrokeStrength = { value: 0 };
      computeUniforms.uStrokeRadius = {
        value: DARK_POOL_WATER.strokeRadius,
      };
      computeUniforms.uReset = { value: 0 };

      const initializationError = gpuCompute.init();
      if (initializationError !== null) {
        throw new Error(
          `Dark Pool water failed to initialize: ${initializationError}`,
        );
      }

      computeRef.current = {
        gpuCompute,
        uniforms: computeUniforms,
        waterVariable,
      };
      uniforms.uWaterState.value =
        gpuCompute.getCurrentRenderTarget(waterVariable).texture;
      if (materialRef.current) {
        materialRef.current.uniforms.uWaterState.value =
          uniforms.uWaterState.value;
      }
      invalidate();
    } catch (error) {
      gpuCompute?.dispose();
      gpuCompute = null;
      onRuntimeFailure(
        error instanceof Error
          ? error
          : new Error("Dark Pool water failed to initialize."),
      );
    }

    return () => {
      if (computeRef.current?.gpuCompute === gpuCompute) {
        computeRef.current = null;
      }
      gpuCompute?.dispose();
    };
  }, [gl, invalidate, onRuntimeFailure, uniforms]);

  useFrame((_, rawDelta) => {
    if (sceneRetired) {
      return;
    }

    const delta = Math.min(rawDelta, 0.05);
    const runtime = runtimeRef.current;
    const cursorLight = cursorLightRef.current;
    const materialUniforms = materialRef.current?.uniforms;
    if (materialUniforms) {
      materialUniforms.uCue.value = runtime.cue;
      materialUniforms.uIntent.value = runtime.intent;
    }

    const compute = computeRef.current;
    if (!compute) {
      return;
    }

    const activity = activityRef.current;
    let stroke = null;
    const pointerActive = runtime.pointerInputActive > 0.5;
    const hasNewPointerEvent =
      pointerActive &&
      runtime.pointerEventSequence !== activity.lastPointerSequence;

    if (hasNewPointerEvent) {
      activity.lastPointerSequence = runtime.pointerEventSequence;
      raycastState.pointerNdc.set(
        runtime.pointerTargetX,
        runtime.pointerTargetY,
      );
      raycastState.raycaster.setFromCamera(raycastState.pointerNdc, camera);
      const intersection = raycastState.raycaster.ray.intersectPlane(
        raycastState.waterPlane,
        raycastState.intersection,
      );
      const pearlIntersection = raycastState.raycaster.ray.intersectPlane(
        raycastState.pearlPlane,
        raycastState.pearlIntersection,
      );

      if (intersection && pearlIntersection) {
        raycastState.pointerUv.set(
          0.5 + intersection.x / DARK_POOL_WATER.surfaceSize,
          0.5 - intersection.z / DARK_POOL_WATER.surfaceSize,
        );
        const pointerInsideWater =
          raycastState.pointerUv.x >= 0 &&
          raycastState.pointerUv.x <= 1 &&
          raycastState.pointerUv.y >= 0 &&
          raycastState.pointerUv.y <= 1;
        if (pointerInsideWater) {
          cursorLight.targetPosition.copy(pearlIntersection);
          cursorLight.targetSurfacePosition.set(
            pearlIntersection.x,
            DARK_POOL_WATER.surfaceY,
            pearlIntersection.z,
          );
          cursorLight.hasSurfaceTarget = true;

          const elapsedMs =
            runtime.pointerEventTime - activity.previousPointerTime;
          const canCreateStroke =
            activity.hasPointerSample &&
            elapsedMs > 0 &&
            elapsedMs <= DARK_POOL_WATER.strokeMaximumGapMs;

          if (canCreateStroke) {
            stroke = getDarkPoolPointerStroke(
              activity.previousPointerUv.x,
              activity.previousPointerUv.y,
              activity.previousPointerTime,
              raycastState.pointerUv.x,
              raycastState.pointerUv.y,
              runtime.pointerEventTime,
            );

            if (stroke) {
              raycastState.strokeStartUv.copy(activity.previousPointerUv);
              raycastState.strokeEndUv.copy(raycastState.pointerUv);
            }
          }

          activity.previousPointerUv.copy(raycastState.pointerUv);
          activity.previousPointerTime = runtime.pointerEventTime;
          activity.hasPointerSample = true;
        } else {
          activity.hasPointerSample = false;
          cursorLight.hasSurfaceTarget = false;
        }
      } else {
        activity.hasPointerSample = false;
        cursorLight.hasSurfaceTarget = false;
      }
    } else {
      if (!pointerActive) {
        activity.hasPointerSample = false;
        activity.lastPointerSequence = runtime.pointerEventSequence;
        cursorLight.hasSurfaceTarget = false;
      }
    }

    const targetLightStrength =
      pointerActive && cursorLight.hasSurfaceTarget ? 1 : 0;
    dampVector3(
      cursorLight.currentPosition,
      cursorLight.targetPosition,
      DARK_POOL_LIGHT.positionDamping,
      delta,
    );
    dampVector3(
      cursorLight.currentSurfacePosition,
      cursorLight.targetSurfacePosition,
      DARK_POOL_LIGHT.positionDamping,
      delta,
    );
    cursorLight.strength = damp(
      cursorLight.strength,
      targetLightStrength,
      DARK_POOL_LIGHT.strengthDamping,
      delta,
    );
    const lotusDistance = Math.hypot(
      cursorLight.currentPosition.x,
      cursorLight.currentPosition.z,
    );
    runtime.lightProximity =
      cursorLight.strength *
      (1 -
        smoothstep(
          lotusDistance,
          DARK_POOL_LIGHT.lotusNearRadius,
          DARK_POOL_LIGHT.lotusFarRadius,
        ));

    const movementEpsilonSquared = DARK_POOL_LIGHT.movementEpsilon ** 2;
    if (
      cursorLight.currentPosition.distanceToSquared(
        cursorLight.targetPosition,
      ) <= movementEpsilonSquared
    ) {
      cursorLight.currentPosition.copy(cursorLight.targetPosition);
    }
    if (
      cursorLight.currentSurfacePosition.distanceToSquared(
        cursorLight.targetSurfacePosition,
      ) <= movementEpsilonSquared
    ) {
      cursorLight.currentSurfacePosition.copy(
        cursorLight.targetSurfacePosition,
      );
    }
    if (
      Math.abs(cursorLight.strength - targetLightStrength) <=
      DARK_POOL_LIGHT.strengthEpsilon
    ) {
      cursorLight.strength = targetLightStrength;
    }

    uniforms.uCursorLightStrength.value = cursorLight.strength;
    if (materialUniforms) {
      materialUniforms.uCursorLightPosition.value.copy(
        cursorLight.currentPosition,
      );
      materialUniforms.uCursorSurfacePosition.value.copy(
        cursorLight.currentSurfacePosition,
      );
      materialUniforms.uCursorLightStrength.value = cursorLight.strength;
    }

    const lightStillMoving =
      cursorLight.currentPosition.distanceToSquared(
        cursorLight.targetPosition,
      ) > movementEpsilonSquared ||
      cursorLight.currentSurfacePosition.distanceToSquared(
        cursorLight.targetSurfacePosition,
      ) > movementEpsilonSquared ||
      Math.abs(cursorLight.strength - targetLightStrength) >
        DARK_POOL_LIGHT.strengthEpsilon;
    if (lightStillMoving) {
      invalidate();
    }

    const shouldResetWater =
      runtime.waterResetSequence !== activity.lastResetSequence;
    if (shouldResetWater) {
      activity.lastResetSequence = runtime.waterResetSequence;
      activity.lastPointerSequence = runtime.pointerEventSequence;
      activity.hasPointerSample = false;
      activity.previousPointerTime = 0;
      activity.remainingSteps = 0;
      activity.accumulator = 0;
      compute.uniforms.uStrokeStrength.value = 0;
      compute.uniforms.uReset.value = 1;
      compute.gpuCompute.compute();
      compute.gpuCompute.compute();
      compute.uniforms.uReset.value = 0;

      const resetTexture = compute.gpuCompute.getCurrentRenderTarget(
        compute.waterVariable,
      ).texture;
      uniforms.uWaterState.value = resetTexture;
      if (materialUniforms) {
        materialUniforms.uWaterState.value = resetTexture;
      }
      return;
    }

    const hasStroke = stroke !== null;
    if (hasStroke) {
      activity.remainingSteps = DARK_POOL_WATER.settleSteps;
      activity.accumulator = Math.max(
        activity.accumulator,
        DARK_POOL_WATER.fixedStepSeconds,
      );
    }

    if (!hasStroke && activity.remainingSteps <= 0) {
      activity.accumulator = 0;
      return;
    }

    activity.accumulator += Math.min(rawDelta, 0.05);
    let substeps = Math.min(
      DARK_POOL_WATER.maxSubsteps,
      activity.remainingSteps,
      Math.floor(
        activity.accumulator / DARK_POOL_WATER.fixedStepSeconds,
      ),
    );
    if (hasStroke && substeps === 0) {
      substeps = 1;
    }

    if (substeps === 0) {
      invalidate();
      return;
    }

    activity.accumulator = Math.max(
      0,
      activity.accumulator - substeps * DARK_POOL_WATER.fixedStepSeconds,
    );

    if (hasStroke) {
      compute.uniforms.uStrokeStartUv.value.copy(
        raycastState.strokeStartUv,
      );
      compute.uniforms.uStrokeEndUv.value.copy(raycastState.strokeEndUv);
      compute.uniforms.uStrokeDirection.value.set(
        stroke.directionX,
        stroke.directionY,
      );
    }
    compute.uniforms.uStrokeRadius.value = DARK_POOL_WATER.strokeRadius;

    for (let step = 0; step < substeps; step += 1) {
      compute.uniforms.uStrokeStrength.value =
        step === 0 && hasStroke ? stroke.strength : 0;
      compute.gpuCompute.compute();
    }
    compute.uniforms.uStrokeStrength.value = 0;
    activity.remainingSteps = Math.max(
      0,
      activity.remainingSteps - substeps,
    );

    if (activity.remainingSteps <= 0) {
      activity.accumulator = 0;
      compute.uniforms.uReset.value = 1;
      compute.gpuCompute.compute();
      compute.gpuCompute.compute();
      compute.uniforms.uReset.value = 0;
    } else {
      invalidate();
    }

    const currentWaterTexture = compute.gpuCompute.getCurrentRenderTarget(
      compute.waterVariable,
    ).texture;
    uniforms.uWaterState.value = currentWaterTexture;
    if (materialUniforms) {
      materialUniforms.uWaterState.value = currentWaterTexture;
    }
  });

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, DARK_POOL_WATER.surfaceY, 0]}
    >
      <planeGeometry
        args={[
          DARK_POOL_WATER.surfaceSize,
          DARK_POOL_WATER.surfaceSize,
          DARK_POOL_WATER.surfaceSegments,
          DARK_POOL_WATER.surfaceSegments,
        ]}
      />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={waterVertexShader}
        fragmentShader={waterFragmentShader}
        depthWrite
      />
    </mesh>
  );
}

// Camera follows the journey as a set of broadcast shots: a continuous
// approach from the pond, then hard cuts between launch shots. The lens is
// set for the visible band between the letterbox bars.
function CameraRig({ motionRef }) {
  const camera = useThree((state) => state.camera);
  const fog = useThree((state) => state.scene.fog);
  const lookRef = useRef(new THREE.Vector3(...JOURNEY_CAMERA.pond.target));
  const baseRef = useRef(new THREE.Vector3(...JOURNEY_CAMERA.pond.position));
  const shotRef = useRef(null);
  const snapRef = useRef(-1);
  const timeRef = useRef(0);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    timeRef.current += delta;
    const time = timeRef.current;
    const motion = motionRef.current;
    const pose = getJourneyCameraPose(motion);
    const base = baseRef.current;
    const look = lookRef.current;

    const cut =
      shotRef.current !== pose.shot || snapRef.current !== motion.snapSequence;
    shotRef.current = pose.shot;
    snapRef.current = motion.snapSequence;

    if (cut || pose.damping === null) {
      base.set(...pose.position);
    } else {
      base.x = damp(base.x, pose.position[0], pose.damping, delta);
      base.y = damp(base.y, pose.position[1], pose.damping, delta);
      base.z = damp(base.z, pose.position[2], pose.damping, delta);
    }
    if (cut || pose.targetDamping === null) {
      look.set(...pose.target);
    } else {
      look.x = damp(look.x, pose.target[0], pose.targetDamping, delta);
      look.y = damp(look.y, pose.target[1], pose.targetDamping, delta);
      look.z = damp(look.z, pose.target[2], pose.targetDamping, delta);
    }

    // Handheld or ground-shake jitter, layered sines so it never loops
    // visibly.
    const shake = pose.shake;
    camera.position.set(
      base.x + shake * (Math.sin(time * 31.7) + Math.sin(time * 13.1) * 0.6),
      base.y + shake * (Math.sin(time * 27.3 + 1.7) + Math.sin(time * 9.4) * 0.6),
      base.z,
    );
    camera.up.set(...(pose.up ?? [0, 1, 0]));
    camera.lookAt(
      look.x + shake * 0.6 * Math.sin(time * 19.9 + 0.4),
      look.y + shake * 0.6 * Math.sin(time * 23.1 + 2.2),
      look.z,
    );

    // An open-gate shot keeps the letterboxed lens while the bars slide off,
    // so the picture opens up instead of zooming.
    const fov = getLetterboxFov(
      pose.lens,
      camera.aspect,
      pose.openGate ? 1 : motion.letterbox,
    );
    // Coming out of the frog's eye the camera starts a few millimetres from
    // the pupil, so the near plane follows it.
    const near = pose.near ?? 0.1;
    if (Math.abs(camera.fov - fov) > 0.001 || camera.near !== near) {
      camera.fov = fov;
      camera.near = near;
      camera.updateProjectionMatrix();
    }

    if (fog?.isFog) {
      fog.near = pose.fogNear;
      fog.far = pose.fogFar;
    }
  });

  return null;
}

function CursorPearl({ cursorLightRef, sceneRetired }) {
  const groupRef = useRef(null);
  const coreMaterialRef = useRef(null);
  const haloMaterialRef = useRef(null);
  const lightRef = useRef(null);
  const haloTexture = useMemo(() => createPearlHaloTexture(), []);

  useEffect(() => () => haloTexture.dispose(), [haloTexture]);

  useFrame(() => {
    if (sceneRetired) {
      return;
    }

    if (!groupRef.current) {
      return;
    }

    const cursorLight = cursorLightRef.current;
    const strength = cursorLight.strength;
    groupRef.current.position.copy(cursorLight.currentPosition);
    groupRef.current.visible = strength > DARK_POOL_LIGHT.strengthEpsilon;
    groupRef.current.scale.setScalar(0.9 + strength * 0.1);

    if (coreMaterialRef.current) {
      coreMaterialRef.current.opacity = strength;
    }
    if (haloMaterialRef.current) {
      haloMaterialRef.current.opacity = strength * 0.62;
    }
    if (lightRef.current) {
      lightRef.current.intensity =
        strength * DARK_POOL_LIGHT.pointIntensity;
    }
  });

  return (
    <group
      ref={groupRef}
      visible={false}
      position={[
        0,
        DARK_POOL_WATER.surfaceY + DARK_POOL_LIGHT.surfaceOffset,
        0,
      ]}
    >
      <sprite
        renderOrder={2}
        scale={[
          DARK_POOL_LIGHT.haloScale,
          DARK_POOL_LIGHT.haloScale,
          1,
        ]}
      >
        <spriteMaterial
          ref={haloMaterialRef}
          map={haloTexture}
          color={DARK_POOL_LIGHT.coreColor}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthTest={false}
          depthWrite={false}
          fog={false}
          toneMapped={false}
        />
      </sprite>
      <mesh renderOrder={3}>
        <sphereGeometry
          args={[DARK_POOL_LIGHT.pearlRadius, 24, 16]}
        />
        <meshBasicMaterial
          ref={coreMaterialRef}
          color={DARK_POOL_LIGHT.coreColor}
          transparent
          opacity={0}
          depthTest={false}
          depthWrite={false}
          fog={false}
          toneMapped={false}
        />
      </mesh>
      <pointLight
        ref={lightRef}
        color={DARK_POOL_LIGHT.color}
        intensity={0}
        distance={DARK_POOL_LIGHT.range}
        decay={DARK_POOL_LIGHT.decay}
      />
    </group>
  );
}

function DarkPoolWorld({
  motionRef,
  onLookAtRocket,
  onLaunch,
  onStartVoyage,
  onDiveIntoSun,
  onHoverChange,
}) {
  const runtimeRef = useRef(createRuntimeState());

  return (
    <>
      <color attach="background" args={[NIGHT_POND_SKY]} />
      <fog
        attach="fog"
        args={[
          NIGHT_POND_SKY,
          JOURNEY_CAMERA.pond.fogNear,
          JOURNEY_CAMERA.pond.fogFar,
        ]}
      />
      <RuntimeController motionRef={motionRef} runtimeRef={runtimeRef} />
      <CameraRig motionRef={motionRef} />
      <JourneySky motionRef={motionRef} />
      <NightPond runtimeRef={runtimeRef} sceneRetired={false} />
      <RocketReflection
        motionRef={motionRef}
        onActivate={onLookAtRocket}
        onHoverChange={onHoverChange}
      />
      <RocketLaunchSite
        motionRef={motionRef}
        onActivate={onLaunch}
        onHoverChange={onHoverChange}
      />
      <SpaceScene
        motionRef={motionRef}
        onActivate={onStartVoyage}
        onSunActivate={onDiveIntoSun}
        onHoverChange={onHoverChange}
      />
    </>
  );
}

function RuntimeUnavailable({ onRuntimeFailure }) {
  const reportedRef = useRef(false);

  useEffect(() => {
    if (!reportedRef.current) {
      reportedRef.current = true;
      onRuntimeFailure(new Error("Dark Pool WebGL2 renderer is unavailable."));
    }
  }, [onRuntimeFailure]);

  return null;
}

export default function DarkPoolScene({
  invalidateRef,
  motionRef,
  onHoverChange,
  onLaunch,
  onLookAtRocket,
  onReady,
  onStartVoyage,
  onDiveIntoSun,
  onRuntimeFailure,
}) {
  const webglAvailable = useMemo(
    () => supportsDarkPoolWebGL(globalThis.document),
    [],
  );

  if (!webglAvailable) {
    return <RuntimeUnavailable onRuntimeFailure={onRuntimeFailure} />;
  }

  return (
    <Canvas
      className="dark-pool-canvas"
      camera={{
        position: JOURNEY_CAMERA.pond.position,
        fov: 42,
        near: 0.1,
        far: 220,
      }}
      dpr={[1, 1.4]}
      frameloop="demand"
      gl={DARK_POOL_RENDERER_OPTIONS}
      events={visibleOnlyEvents}
    >
      <SceneBridge
        invalidateRef={invalidateRef}
        onReady={onReady}
        onRuntimeFailure={onRuntimeFailure}
      />
      <DarkPoolWorld
        motionRef={motionRef}
        onHoverChange={onHoverChange}
        onLaunch={onLaunch}
        onLookAtRocket={onLookAtRocket}
        onStartVoyage={onStartVoyage}
        onDiveIntoSun={onDiveIntoSun}
      />
    </Canvas>
  );
}

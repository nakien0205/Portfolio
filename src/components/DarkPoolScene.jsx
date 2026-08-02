import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GPUComputationRenderer } from "three/addons/misc/GPUComputationRenderer.js";
import {
  DARK_POOL_CAMERA,
  DARK_POOL_LIGHT,
  DARK_POOL_PHASE,
  DARK_POOL_RENDERER_OPTIONS,
  DARK_POOL_WATER,
  getDarkPoolPointerStroke,
  getDarkPoolCameraDistance,
  getDarkPoolCameraPosition,
  supportsDarkPoolWebGL,
} from "../darkPoolRuntime.js";
import LotusFragmentStorm from "./LotusFragmentStorm.jsx";
import LotusSystem from "./LotusSystem.jsx";

const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;
const smoothstep = THREE.MathUtils.smoothstep;
const INITIAL_CAMERA_POSITION = getDarkPoolCameraPosition(
  DARK_POOL_CAMERA.dormantElevationDegrees,
);
export const LOTUS_ASSEMBLE_READY_BACKGROUND = "#0b0306";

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
    intent: 0,
    cue: 0,
    recognition: 0,
    pressure: 0,
    rise: 0,
    cameraTopDown: 0,
    open: 0,
    settle: 0,
    petalDissolveProgress: 0,
    petalReturnOpacity: 1,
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

function RuntimeController({
  motionRef,
  runtimeRef,
  sceneRetired,
}) {
  const invalidate = useThree((state) => state.invalidate);

  useFrame((_, rawDelta) => {
    if (sceneRetired) {
      return;
    }

    const delta = Math.min(rawDelta, 0.05);
    const motion = motionRef.current;
    const runtime = runtimeRef.current;
    const targetIntent = Math.max(motion.hover, motion.focus);
    const pointerInputEnabled = motion.phase === DARK_POOL_PHASE.DORMANT;
    const targetResponse = pointerInputEnabled ? motion.pointerActive : 0;

    runtime.pointerTargetX = motion.pointerX;
    runtime.pointerTargetY = motion.pointerY;
    runtime.pointerInputActive = targetResponse;
    runtime.pointerEventSequence = motion.pointerEventSequence;
    runtime.pointerEventTime = motion.pointerEventTime;
    runtime.waterResetSequence = motion.waterResetSequence;

    runtime.pointerX = damp(runtime.pointerX, motion.pointerX, 5.8, delta);
    runtime.pointerY = damp(runtime.pointerY, motion.pointerY, 5.8, delta);
    runtime.response = damp(runtime.response, targetResponse, 4.2, delta);
    runtime.intent = damp(runtime.intent, targetIntent, 9.5, delta);
    runtime.cue = damp(runtime.cue, motion.cue, 8, delta);
    runtime.recognition = damp(
      runtime.recognition,
      motion.recognition,
      9,
      delta,
    );
    runtime.pressure = damp(runtime.pressure, motion.pressure, 12, delta);
    runtime.rise = damp(runtime.rise, motion.rise, 9, delta);
    runtime.cameraTopDown = damp(
      runtime.cameraTopDown,
      motion.cameraTopDown,
      6,
      delta,
    );
    runtime.open = damp(runtime.open, motion.open, 8, delta);
    runtime.settle = damp(runtime.settle, motion.settle, 7, delta);
    runtime.petalDissolveProgress = motion.petalDissolveProgress;
    runtime.petalReturnOpacity = motion.petalReturnOpacity;

    const stillMoving =
      Math.abs(runtime.pointerX - motion.pointerX) > 0.0005 ||
      Math.abs(runtime.pointerY - motion.pointerY) > 0.0005 ||
      Math.abs(runtime.response - targetResponse) > 0.0005 ||
      Math.abs(runtime.intent - targetIntent) > 0.0005 ||
      Math.abs(runtime.cue - motion.cue) > 0.0005 ||
      Math.abs(runtime.recognition - motion.recognition) > 0.0005 ||
      Math.abs(runtime.pressure - motion.pressure) > 0.0005 ||
      Math.abs(runtime.rise - motion.rise) > 0.0005 ||
      Math.abs(runtime.cameraTopDown - motion.cameraTopDown) > 0.0005 ||
      Math.abs(runtime.open - motion.open) > 0.0005 ||
      Math.abs(runtime.settle - motion.settle) > 0.0005;

    if (stillMoving) {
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

function CameraRig({
  hubDistanceScale = 1,
  runtimeRef,
  sceneRetired,
}) {
  const camera = useThree((state) => state.camera);
  const fog = useThree((state) => state.scene.fog);

  useFrame((_, rawDelta) => {
    if (sceneRetired) {
      return;
    }

    const delta = Math.min(rawDelta, 0.05);
    const runtime = runtimeRef.current;
    const elevationDegrees = THREE.MathUtils.lerp(
      DARK_POOL_CAMERA.dormantElevationDegrees,
      DARK_POOL_CAMERA.activatedElevationDegrees,
      runtime.cameraTopDown,
    );
    const elevationRadians = THREE.MathUtils.degToRad(elevationDegrees);
    const orbitDistance =
      getDarkPoolCameraDistance(
        camera.aspect,
        runtime.cameraTopDown,
      ) *
      THREE.MathUtils.lerp(
        1,
        hubDistanceScale,
        runtime.cameraTopDown,
      );
    const distanceScale =
      orbitDistance / DARK_POOL_CAMERA.orbitDistance;
    const horizontalRadius =
      Math.cos(elevationRadians) * orbitDistance;
    const targetX = clamp(
      runtime.pointerX * 0.12 * (1 - runtime.cameraTopDown),
      -horizontalRadius,
      horizontalRadius,
    );
    const targetZ = Math.sqrt(
      Math.max(0, horizontalRadius ** 2 - targetX ** 2),
    );
    const targetY =
      DARK_POOL_CAMERA.target[1] +
      Math.sin(elevationRadians) * orbitDistance;

    camera.position.x = damp(
      camera.position.x,
      targetX,
      5,
      delta,
    );
    camera.position.y = damp(
      camera.position.y,
      targetY,
      5,
      delta,
    );
    camera.position.z = damp(
      camera.position.z,
      targetZ,
      5,
      delta,
    );
    camera.up.set(0, 0, -1);
    camera.lookAt(...DARK_POOL_CAMERA.target);

    if (fog?.isFog) {
      fog.near = DARK_POOL_CAMERA.fogNear * distanceScale;
      fog.far = DARK_POOL_CAMERA.fogFar * distanceScale;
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
  documentAssemblyRef,
  hubInteractionRef,
  hubLayout,
  motionRef,
  onActivate,
  onDestinationActivate,
  onHoverChange,
  onRuntimeFailure,
  retrievedIds,
  sceneRetired,
  selectedId,
  stormRuntimeRef,
  transitionCaptureRef,
  transitionRef,
}) {
  const runtimeRef = useRef(createRuntimeState());
  const cursorLightRef = useRef(null);
  if (cursorLightRef.current === null) {
    cursorLightRef.current = createCursorLightState();
  }

  return (
    <>
      <color
        attach="background"
        args={[
          sceneRetired
            ? LOTUS_ASSEMBLE_READY_BACKGROUND
            : "#020d10",
        ]}
      />
      <fog
        attach="fog"
        args={[
          sceneRetired
            ? LOTUS_ASSEMBLE_READY_BACKGROUND
            : "#020d10",
          DARK_POOL_CAMERA.fogNear,
          DARK_POOL_CAMERA.fogFar,
        ]}
      />
      <RuntimeController
        motionRef={motionRef}
        runtimeRef={runtimeRef}
        sceneRetired={sceneRetired}
      />
      <CameraRig
        hubDistanceScale={hubLayout?.cameraFit.distanceScale}
        runtimeRef={runtimeRef}
        sceneRetired={sceneRetired}
      />
      <group
        name="dark-pool-retirable-scene"
        visible={!sceneRetired}
      >
        <ambientLight color="#6a9690" intensity={0.22} />
        <directionalLight
          color="#dce9e4"
          intensity={0.38}
          position={[-2.5, 4.5, 3.5]}
        />
        <WaterSurface
          cursorLightRef={cursorLightRef}
          runtimeRef={runtimeRef}
          onRuntimeFailure={onRuntimeFailure}
          sceneRetired={sceneRetired}
        />
        <CursorPearl
          cursorLightRef={cursorLightRef}
          sceneRetired={sceneRetired}
        />
      </group>
      <LotusSystem
        documentAssemblyRef={documentAssemblyRef}
        interactionRef={hubInteractionRef}
        layout={hubLayout}
        onDestinationActivate={onDestinationActivate}
        phase={motionRef.current.phase}
        retrievedIds={retrievedIds}
        runtimeRef={runtimeRef}
        sceneRetired={sceneRetired}
        selectedId={selectedId}
        transitionCaptureRef={transitionCaptureRef}
        transitionRef={transitionRef}
        onActivate={onActivate}
        onHoverChange={onHoverChange}
      />
      <LotusFragmentStorm
        documentAssemblyRef={documentAssemblyRef}
        runtimeRef={stormRuntimeRef}
        sceneRetired={sceneRetired}
        selectedId={selectedId}
        transitionRef={transitionRef}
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
  documentAssemblyRef,
  hubInteractionRef,
  hubLayout,
  invalidateRef,
  motionRef,
  onActivate,
  onDestinationActivate,
  onHoverChange,
  onReady,
  onRuntimeFailure,
  retrievedIds,
  sceneRetired,
  selectedId,
  stormRuntimeRef,
  transitionCaptureRef,
  transitionRef,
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
        position: INITIAL_CAMERA_POSITION,
        up: [0, 0, -1],
        fov: DARK_POOL_CAMERA.fovDegrees,
        near: 0.1,
        far: 40,
      }}
      dpr={[1, 1.4]}
      frameloop="demand"
      gl={DARK_POOL_RENDERER_OPTIONS}
    >
      <SceneBridge
        invalidateRef={invalidateRef}
        onReady={onReady}
        onRuntimeFailure={onRuntimeFailure}
      />
      <DarkPoolWorld
        documentAssemblyRef={documentAssemblyRef}
        hubInteractionRef={hubInteractionRef}
        hubLayout={hubLayout}
        motionRef={motionRef}
        onActivate={onActivate}
        onDestinationActivate={onDestinationActivate}
        onHoverChange={onHoverChange}
        onRuntimeFailure={onRuntimeFailure}
        retrievedIds={retrievedIds}
        sceneRetired={sceneRetired}
        selectedId={selectedId}
        stormRuntimeRef={stormRuntimeRef}
        transitionCaptureRef={transitionCaptureRef}
        transitionRef={transitionRef}
      />
    </Canvas>
  );
}

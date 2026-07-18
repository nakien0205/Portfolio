import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GPUComputationRenderer } from "three/addons/misc/GPUComputationRenderer.js";
import {
  DARK_POOL_CAMERA,
  DARK_POOL_PHASE,
  DARK_POOL_RENDERER_OPTIONS,
  DARK_POOL_WATER,
  getDarkPoolPointerStroke,
  getDarkPoolCameraDistance,
  getDarkPoolCameraPosition,
  supportsDarkPoolWebGL,
} from "../darkPoolRuntime.js";

const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;
const smoothstep = THREE.MathUtils.smoothstep;
const INITIAL_CAMERA_POSITION = getDarkPoolCameraPosition(
  DARK_POOL_CAMERA.dormantElevationDegrees,
);

const LOTUS_SHELL = Object.freeze([
  ...Array.from({ length: 5 }, (_, index) => ({
    id: `outer-${index}`,
    angle: (index / 5) * Math.PI * 2,
    scale: 1,
    openAngle: 1.12,
    delay: index * 0.035,
    color: "#82b9ad",
  })),
  ...Array.from({ length: 5 }, (_, index) => ({
    id: `inner-${index}`,
    angle: ((index + 0.5) / 5) * Math.PI * 2,
    scale: 0.76,
    openAngle: 0.82,
    delay: 0.12 + index * 0.028,
    color: "#b7d5cc",
  })),
]);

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
  varying vec3 vWaterNormal;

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
    vWaterNormal = normalize(
      vec3(
        (left - right) * uNormalScale,
        (down - up) * uNormalScale,
        1.0
      )
    );

    vec3 displaced = position;
    displaced.z += height * uDisplacementScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const waterFragmentShader = `
  uniform float uCue;
  uniform float uIntent;
  varying vec2 vUv;
  varying float vHeight;
  varying vec3 vWaterNormal;

  void main() {
    vec2 centered = vUv - 0.5;
    float centerField = exp(-34.0 * dot(centered, centered));
    float radius = length(centered);
    vec3 normal = normalize(vWaterNormal);
    vec3 lightDirection = normalize(vec3(-0.24, 0.35, 0.91));
    vec3 sheenDirection = normalize(vec3(0.28, -0.18, 0.94));
    float directional = max(dot(normal, lightDirection), 0.0);
    float slope = clamp(length(normal.xy), 0.0, 1.0);
    float sheen = pow(max(dot(normal, sheenDirection), 0.0), 18.0);

    vec3 pelagic = vec3(0.008, 0.043, 0.052);
    vec3 deepWater = vec3(0.027, 0.125, 0.137);
    vec3 sonar = vec3(0.416, 0.776, 0.733);
    float waveSignal = clamp(abs(vHeight) * 30.0 + slope * 0.8, 0.0, 1.0);
    float depthMix = clamp(0.34 + vHeight * 1.5, 0.24, 0.46);
    vec3 color = mix(pelagic, deepWater, depthMix);
    color *= 0.68 + directional * 0.38;
    color += sonar * (waveSignal * 0.24 + sheen * 0.04);
    color += sonar * centerField * (uCue * 0.09 + uIntent * 0.1);

    float vignette = 1.0 - smoothstep(0.2, 0.72, radius);
    color *= 0.56 + vignette * 0.44;
    gl_FragColor = vec4(color, 1.0);
  }
`;

function createPetalGeometry() {
  const lengthSegments = 18;
  const widthSegments = 6;
  const positions = [];
  const indices = [];
  const uvs = [];

  for (let row = 0; row <= lengthSegments; row += 1) {
    const v = row / lengthSegments;
    const width = Math.pow(Math.sin(Math.PI * v), 0.72) * 0.62;
    const length = v * 1.72;
    const tipCurl = v * v * 0.18;

    for (let column = 0; column <= widthSegments; column += 1) {
      const u = (column / widthSegments) * 2 - 1;
      const rib = 1 - u * u;
      positions.push(
        u * width,
        length,
        rib * Math.sin(Math.PI * v) * 0.18 + tipCurl,
      );
      uvs.push(column / widthSegments, v);
    }
  }

  const stride = widthSegments + 1;
  for (let row = 0; row < lengthSegments; row += 1) {
    for (let column = 0; column < widthSegments; column += 1) {
      const a = row * stride + column;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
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
    intent: 0,
    cue: 0,
    recognition: 0,
    pressure: 0,
    rise: 0,
    cameraTopDown: 0,
    open: 0,
    settle: 0,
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
    const targetIntent = Math.max(motion.hover, motion.focus);
    const targetResponse = motion.pointerActive;

    runtime.pointerTargetX = motion.pointerX;
    runtime.pointerTargetY = motion.pointerY;
    runtime.pointerInputActive =
      motion.phase === DARK_POOL_PHASE.DORMANT ? targetResponse : 0;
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

function WaterSurface({ runtimeRef, onRuntimeFailure }) {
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
      pointerNdc: new THREE.Vector2(),
      pointerUv: new THREE.Vector2(),
      raycaster: new THREE.Raycaster(),
      strokeEndUv: new THREE.Vector2(0.5, 0.5),
      strokeStartUv: new THREE.Vector2(0.5, 0.5),
      waterPlane: new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        -DARK_POOL_WATER.surfaceY,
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
    }),
    [fallbackTexture],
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
    const runtime = runtimeRef.current;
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

      if (intersection) {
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
        }
      } else {
        activity.hasPointerSample = false;
      }
    } else {
      if (!pointerActive) {
        activity.hasPointerSample = false;
        activity.lastPointerSequence = runtime.pointerEventSequence;
      }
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

function LotusForm({ runtimeRef, onActivate, onHoverChange }) {
  const groupRef = useRef(null);
  const coreRef = useRef(null);
  const hitRef = useRef(null);
  const petalRefs = useRef([]);
  const petalMaterialRefs = useRef([]);
  const edgeMaterialRefs = useRef([]);
  const petalGeometry = useMemo(() => createPetalGeometry(), []);

  useEffect(() => () => petalGeometry.dispose(), [petalGeometry]);

  useFrame((_, rawDelta) => {
    if (!groupRef.current) {
      return;
    }

    const delta = Math.min(rawDelta, 0.05);
    const runtime = runtimeRef.current;
    const prominence = clamp(
      runtime.cue * 0.38 +
        runtime.response * 0.4 +
        runtime.intent * 0.74 +
        runtime.recognition * 0.42,
      0,
      1,
    );

    groupRef.current.position.y = damp(
      groupRef.current.position.y,
      -0.64 + runtime.rise * 0.64 + runtime.intent * 0.06,
      7,
      delta,
    );
    groupRef.current.rotation.y = damp(
      groupRef.current.rotation.y,
      runtime.pointerX * 0.08 * (1 - runtime.open * 0.65),
      5,
      delta,
    );
    groupRef.current.rotation.x = damp(
      groupRef.current.rotation.x,
      -0.08 + runtime.pointerY * 0.025,
      5,
      delta,
    );
    groupRef.current.scale.setScalar(
      damp(
        groupRef.current.scale.x,
        0.88 + runtime.rise * 0.12 + runtime.intent * 0.025,
        7,
        delta,
      ),
    );

    LOTUS_SHELL.forEach((config, index) => {
      const petal = petalRefs.current[index];
      const material = petalMaterialRefs.current[index];
      const edgeMaterial = edgeMaterialRefs.current[index];
      if (!petal || !material || !edgeMaterial) {
        return;
      }

      const localOpen = smoothstep(
        runtime.open,
        config.delay,
        Math.min(1, config.delay + 0.72),
      );
      const targetRotation = 0.08 + config.openAngle * localOpen;
      const targetScale = config.scale * (1 + prominence * 0.018);

      petal.rotation.x = damp(petal.rotation.x, targetRotation, 8, delta);
      petal.position.y = damp(
        petal.position.y,
        (config.scale < 1 ? 0.04 : 0) + localOpen * 0.025,
        8,
        delta,
      );
      petal.scale.setScalar(
        damp(petal.scale.x, targetScale, 8, delta),
      );

      material.opacity = 0.2 + prominence * 0.34 + runtime.open * 0.24;
      material.emissiveIntensity =
        0.06 + prominence * 0.72 + runtime.settle * 0.16;
      material.roughness = 0.6 - prominence * 0.16;
      edgeMaterial.opacity =
        0.04 + runtime.intent * 0.78 + runtime.cue * 0.16 + runtime.open * 0.12;
    });

    if (coreRef.current) {
      coreRef.current.material.opacity =
        0.08 + prominence * 0.24 + runtime.open * 0.48;
      coreRef.current.material.emissiveIntensity =
        0.18 + prominence * 1.1 + runtime.open * 0.72;
      coreRef.current.scale.setScalar(0.38 + runtime.open * 0.24);
    }

    if (hitRef.current) {
      hitRef.current.visible = runtime.open < 0.92;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.64, 0]} scale={0.88}>
      {LOTUS_SHELL.map((config, index) => (
        <group key={config.id} rotation={[0, config.angle, 0]}>
          <mesh
            ref={(node) => {
              petalRefs.current[index] = node;
            }}
            rotation={[0.08, 0, 0]}
            scale={config.scale}
          >
            <primitive object={petalGeometry} attach="geometry" />
            <meshStandardMaterial
              ref={(node) => {
                petalMaterialRefs.current[index] = node;
              }}
              color={config.color}
              emissive="#6ac6bb"
              emissiveIntensity={0.06}
              transparent
              opacity={0.2}
              roughness={0.6}
              metalness={0.04}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
            <lineSegments>
              <edgesGeometry args={[petalGeometry, 28]} />
              <lineBasicMaterial
                ref={(node) => {
                  edgeMaterialRefs.current[index] = node;
                }}
                color="#e8efe9"
                transparent
                opacity={0.04}
                depthWrite={false}
              />
            </lineSegments>
          </mesh>
        </group>
      ))}

      <mesh ref={coreRef} position={[0, 0.18, 0]} scale={0.38}>
        <sphereGeometry args={[0.44, 24, 16]} />
        <meshStandardMaterial
          color="#b8d8cf"
          emissive="#6ac6bb"
          emissiveIntensity={0.18}
          transparent
          opacity={0.08}
          roughness={0.52}
          depthWrite={false}
        />
      </mesh>

      <mesh
        ref={hitRef}
        position={[0, 0.72, 0]}
        scale={[1.05, 1.4, 1.05]}
        onPointerOver={(event) => {
          event.stopPropagation();
          onHoverChange(true);
        }}
        onPointerOut={(event) => {
          event.stopPropagation();
          onHoverChange(false);
        }}
        onClick={(event) => {
          event.stopPropagation();
          onActivate();
        }}
      >
        <sphereGeometry args={[0.9, 16, 12]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          colorWrite={false}
        />
      </mesh>
    </group>
  );
}

function CameraRig({ runtimeRef }) {
  const camera = useThree((state) => state.camera);
  const fog = useThree((state) => state.scene.fog);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const runtime = runtimeRef.current;
    const elevationDegrees = THREE.MathUtils.lerp(
      DARK_POOL_CAMERA.dormantElevationDegrees,
      DARK_POOL_CAMERA.activatedElevationDegrees,
      runtime.cameraTopDown,
    );
    const elevationRadians = THREE.MathUtils.degToRad(elevationDegrees);
    const orbitDistance = getDarkPoolCameraDistance(
      camera.aspect,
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

function LocalLight({ runtimeRef }) {
  const lightRef = useRef(null);

  useFrame(() => {
    if (!lightRef.current) {
      return;
    }

    const runtime = runtimeRef.current;
    lightRef.current.position.x = runtime.pointerX * 2.4;
    lightRef.current.position.z = runtime.pointerY * -1.5 + 1.4;
    lightRef.current.intensity =
      0.45 + runtime.response * 1.1 + runtime.intent * 0.75 + runtime.cue * 0.36;
  });

  return (
    <pointLight
      ref={lightRef}
      color="#6ac6bb"
      position={[0, 1.8, 1.4]}
      intensity={0.45}
      distance={7}
      decay={2}
    />
  );
}

function DarkPoolWorld({
  motionRef,
  onActivate,
  onHoverChange,
  onRuntimeFailure,
}) {
  const runtimeRef = useRef(createRuntimeState());

  return (
    <>
      <color attach="background" args={["#020d10"]} />
      <fog
        attach="fog"
        args={[
          "#020d10",
          DARK_POOL_CAMERA.fogNear,
          DARK_POOL_CAMERA.fogFar,
        ]}
      />
      <ambientLight color="#6a9690" intensity={0.22} />
      <directionalLight
        color="#dce9e4"
        intensity={0.38}
        position={[-2.5, 4.5, 3.5]}
      />
      <RuntimeController motionRef={motionRef} runtimeRef={runtimeRef} />
      <CameraRig runtimeRef={runtimeRef} />
      <LocalLight runtimeRef={runtimeRef} />
      <WaterSurface
        runtimeRef={runtimeRef}
        onRuntimeFailure={onRuntimeFailure}
      />
      <LotusForm
        runtimeRef={runtimeRef}
        onActivate={onActivate}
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
  onActivate,
  onHoverChange,
  onReady,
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
        motionRef={motionRef}
        onActivate={onActivate}
        onHoverChange={onHoverChange}
        onRuntimeFailure={onRuntimeFailure}
      />
    </Canvas>
  );
}

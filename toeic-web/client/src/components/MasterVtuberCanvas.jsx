import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

/**
 * 3D VTuber Avatar for Master AI using Three.js + @pixiv/three-vrm
 * Supports: Idle breathing, auto-blink, lip-sync while speaking,
 * state-driven head gestures (listening/thinking/speaking), and mouse look-at.
 */
export default function MasterVtuberCanvas({
  modelUrl = '/models/master.vrm',
  speaking = false,
  listening = false,
  thinking = false,
}) {
  const containerRef = useRef(null);
  const stateRef = useRef({ speaking, listening, thinking });
  stateRef.current = { speaking, listening, thinking };

  const [loadPct, setLoadPct] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let animId = 0;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 360;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(28, width / height, 0.1, 20);
    camera.position.set(0, 1.38, 1.25);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // Soft studio lighting for dreamy glassmorphism
    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff5fb, 1.15);
    keyLight.position.set(1.2, 2.2, 2.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6ee7b7, 0.75);
    rimLight.position.set(-1.5, 1.6, -1.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xc4b5fd, 0.45);
    fillLight.position.set(-1.2, 1.0, 1.5);
    scene.add(fillLight);

    // LookAt target for eyes
    const lookTarget = new THREE.Object3D();
    lookTarget.position.set(0, 1.42, 2.0);
    scene.add(lookTarget);

    let vrm = null;
    const mouse = { x: 0, y: 0 };

    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };
    const onPointerLeave = () => {
      mouse.x = 0;
      mouse.y = 0;
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', onPointerLeave);

    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));

    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;
        const loadedVrm = gltf.userData.vrm;
        if (!loadedVrm) {
          setLoadError('Không đọc được dữ liệu VRM từ file.');
          return;
        }

        VRMUtils.rotateVRM0(loadedVrm);

        loadedVrm.scene.traverse((obj) => {
          obj.frustumCulled = false;
        });

        scene.add(loadedVrm.scene);
        vrm = loadedVrm;

        if (vrm.lookAt) {
          vrm.lookAt.target = lookTarget;
        }

        // Apply initial relaxed arm pose BEFORE SpringBones initialize/update
        const lUpperInit = vrm.humanoid?.getNormalizedBoneNode('leftUpperArm');
        const rUpperInit = vrm.humanoid?.getNormalizedBoneNode('rightUpperArm');
        const lLowerInit = vrm.humanoid?.getNormalizedBoneNode('leftLowerArm');
        const rLowerInit = vrm.humanoid?.getNormalizedBoneNode('rightLowerArm');
        if (lUpperInit) {
          lUpperInit.rotation.z = 1.22;
          lUpperInit.rotation.x = 0.06;
        }
        if (rUpperInit) {
          rUpperInit.rotation.z = -1.22;
          rUpperInit.rotation.x = 0.06;
        }
        if (lLowerInit) lLowerInit.rotation.z = 0.12;
        if (rLowerInit) rLowerInit.rotation.z = -0.12;

        vrm.humanoid?.update();
        vrm.scene.updateMatrixWorld(true);
        vrm.springBoneManager?.reset();

        // Frame camera on upper body (waist-up portrait like VRoid Hub)
        const headNode = vrm.humanoid?.getNormalizedBoneNode('head');
        if (headNode) {
          const headPos = new THREE.Vector3();
          headNode.getWorldPosition(headPos);
          camera.position.set(0, headPos.y - 0.16, 1.65);
          camera.lookAt(0, headPos.y - 0.18, 0);
          lookTarget.position.set(0, headPos.y, 2.0);
        }

        setLoaded(true);
      },
      (progress) => {
        if (progress.total > 0) {
          setLoadPct(Math.min(100, Math.round((progress.loaded / progress.total) * 100)));
        }
      },
      (err) => {
        if (!disposed) {
          setLoadError(err?.message || 'Không thể tải model 3D VRM.');
        }
      }
    );

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let nextBlink = 2.5;
    let blinkProgress = -1;
    let mouthLevel = 0;

    const animate = () => {
      if (disposed) return;
      animId = requestAnimationFrame(animate);

      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const { speaking: isSpeaking, listening: isListening, thinking: isThinking } = stateRef.current;

      if (vrm) {
        const humanoid = vrm.humanoid;
        const exp = vrm.expressionManager;

        // 1. Relaxed arms + subtle idle sway
        const lUpper = humanoid?.getNormalizedBoneNode('leftUpperArm');
        const rUpper = humanoid?.getNormalizedBoneNode('rightUpperArm');
        const lLower = humanoid?.getNormalizedBoneNode('leftLowerArm');
        const rLower = humanoid?.getNormalizedBoneNode('rightLowerArm');

        const armIdle = Math.sin(elapsed * 1.4) * 0.025;
        if (lUpper) {
          lUpper.rotation.z = 1.22 + armIdle;
          lUpper.rotation.x = 0.06;
        }
        if (rUpper) {
          rUpper.rotation.z = -1.22 - armIdle;
          rUpper.rotation.x = 0.06;
        }
        if (lLower) lLower.rotation.z = 0.12;
        if (rLower) rLower.rotation.z = -0.12;

        // 2. Breathing & body sway
        const spine = humanoid?.getNormalizedBoneNode('spine');
        const chest = humanoid?.getNormalizedBoneNode('chest');
        const hips = humanoid?.getNormalizedBoneNode('hips');
        if (spine) spine.rotation.x = Math.sin(elapsed * 1.6) * 0.022;
        if (chest) chest.rotation.x = Math.sin(elapsed * 1.6 + 0.4) * 0.018;
        if (hips) hips.rotation.y = Math.sin(elapsed * 0.7) * 0.035;

        // 3. Head gesture based on AI state + mouse look-at
        const head = humanoid?.getNormalizedBoneNode('head');
        const neck = humanoid?.getNormalizedBoneNode('neck');
        let targetHeadX = -mouse.y * 0.12;
        let targetHeadY = mouse.x * 0.18;
        let targetHeadZ = 0;

        if (isSpeaking) {
          targetHeadX += Math.sin(elapsed * 5.5) * 0.045;
          targetHeadY += Math.sin(elapsed * 2.3) * 0.06;
        } else if (isListening) {
          targetHeadZ = 0.09;
          targetHeadX += 0.04;
        } else if (isThinking) {
          targetHeadY = -0.14 + Math.sin(elapsed * 1.5) * 0.04;
          targetHeadX = -0.07;
        }

        if (head) {
          head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, targetHeadX, 0.1);
          head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, targetHeadY, 0.1);
          head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, targetHeadZ, 0.1);
        }
        if (neck) {
          neck.rotation.x = THREE.MathUtils.lerp(neck.rotation.x, targetHeadX * 0.35, 0.1);
          neck.rotation.y = THREE.MathUtils.lerp(neck.rotation.y, targetHeadY * 0.35, 0.1);
        }

        // Update eye look-at target
        lookTarget.position.x = THREE.MathUtils.lerp(lookTarget.position.x, mouse.x * 0.6, 0.12);
        lookTarget.position.y = THREE.MathUtils.lerp(
          lookTarget.position.y,
          1.42 + mouse.y * 0.35 + (isThinking ? 0.25 : 0),
          0.12
        );

        // 4. Auto-blink
        if (elapsed >= nextBlink && blinkProgress < 0) {
          blinkProgress = 0;
          nextBlink = elapsed + 2.4 + Math.random() * 2.8;
        }
        let blinkVal = 0;
        if (blinkProgress >= 0) {
          blinkProgress += delta * 6.5;
          if (blinkProgress >= 1) {
            blinkProgress = -1;
            blinkVal = 0;
          } else {
            blinkVal = Math.sin(blinkProgress * Math.PI);
          }
        }
        exp?.setValue('blink', blinkVal);

        // 5. Lip-sync & Mood expressions
        const targetMouth = isSpeaking
          ? 0.25 + 0.55 * Math.abs(Math.sin(elapsed * 13.5) * Math.cos(elapsed * 5.2))
          : 0;
        mouthLevel = THREE.MathUtils.lerp(mouthLevel, targetMouth, 0.35);

        const vowelWave = Math.sin(elapsed * 9.0);
        exp?.setValue('aa', mouthLevel * (vowelWave > -0.2 ? 0.9 : 0.25));
        exp?.setValue('ih', isSpeaking ? mouthLevel * Math.max(0, Math.sin(elapsed * 11.2)) * 0.45 : 0);
        exp?.setValue('ou', isSpeaking ? mouthLevel * Math.max(0, -vowelWave) * 0.55 : 0);
        exp?.setValue('oh', isSpeaking ? mouthLevel * Math.max(0, Math.cos(elapsed * 7.5)) * 0.4 : 0);

        exp?.setValue('happy', isSpeaking ? 0.42 : isListening ? 0.2 : 0.12);

        vrm.update(delta);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl]);

  return (
    <div className="relative w-full h-full min-h-[320px] rounded-2xl overflow-hidden bg-gradient-to-b from-[#132a3a]/90 via-[#1b2240]/85 to-[#0b131e]/95 border border-white/20 shadow-inner">
      {/* Subtle studio glow behind avatar */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-6 left-1/2 -translate-x-1/2 w-48 h-48 rounded-full bg-[#34D399]/25 blur-3xl" />
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-56 h-40 rounded-full bg-[#A78BFA]/25 blur-3xl" />
      </div>

      <div ref={containerRef} className="w-full h-full relative z-10 cursor-grab active:cursor-grabbing" />

      {!loaded && !loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#091924]/80 backdrop-blur-sm text-white p-4">
          <div className="text-xs font-bold tracking-wide">Đang tải model 3D Master VTuber... {loadPct}%</div>
          <div className="w-44 h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#34D399] via-[#22b8cf] to-[#A78BFA] transition-all duration-200"
              style={{ width: `${loadPct}%` }}
            />
          </div>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4 text-center text-xs text-pink-200 bg-[#091924]/90">
          {loadError}
        </div>
      )}

      {/* Live status pill */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
        <span className="px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              listening
                ? 'bg-pink-400 animate-ping'
                : speaking
                  ? 'bg-emerald-400 animate-pulse'
                  : thinking
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-emerald-400'
            }`}
          />
          {listening
            ? 'Đang nghe bạn...'
            : thinking
              ? 'Đang suy nghĩ...'
              : speaking
                ? 'Master đang nói'
                : 'Master 3D Ready'}
        </span>
      </div>
    </div>
  );
}

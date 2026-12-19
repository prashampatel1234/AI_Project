import { useEffect, useMemo, useState } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";

export function ParticleBackground() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initParticlesEngine(async (engine) => {
      await loadSlim(engine);
    }).then(() => setReady(true));
  }, []);

  const options = useMemo(
    () => ({
      fullScreen: { enable: false },
      background: { color: { value: "transparent" } },
      fpsLimit: 60,
      detectRetina: true,
      interactivity: {
        events: {
          onHover: { enable: true, mode: "repulse" },
        },
        modes: { repulse: { distance: 80, duration: 0.4 } },
      },
      particles: {
        number: { value: 70, density: { enable: true, area: 900 } },
        color: { value: ["#F0F2FF", "#00E5FF", "#6C63FF"] },
        opacity: { value: { min: 0.2, max: 0.7 } },
        size: { value: { min: 1, max: 2.4 } },
        move: {
          enable: true,
          speed: 0.6,
          direction: "none",
          outModes: { default: "out" },
        },
        links: {
          enable: true,
          distance: 130,
          color: "#00E5FF",
          opacity: 0.18,
          width: 1,
        },
      },
    }),
    [],
  );

  if (!ready) return null;
  return (
    <div className="absolute inset-0 -z-0 pointer-events-none">
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <Particles id="hero-particles" options={options as any} className="absolute inset-0" />
    </div>
  );
}

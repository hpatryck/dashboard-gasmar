'use client';
/**
 * Tanque horizontal (cilindro + tampos elipsoidais) sobre selas de concreto.
 * A corrosão visual é proporcional ao desgaste: a cor vai do cinza metálico ao
 * marrom-avermelhado, a rugosidade aumenta e manchas de ferrugem aparecem por cima.
 */
import { useMemo } from 'react';
import * as THREE from 'three';

export const TANQUE = {
  raio: 1.6,
  comprimento: 7,
  /** Altura do eixo do tanque em relação ao chão. */
  alturaEixo: 2.4,
} as const;

const COR_METAL = new THREE.Color('#aeb6bf');
const COR_FERRUGEM = new THREE.Color('#7a3a1c');

/**
 * Fração visual de corrosão (0–1), linear no desgaste e saturando em 85%.
 * Ex.: 20% (ATENÇÃO) → 0,24; 50% (CRÍTICO) → 0,59; 75% (SUBSTITUIR) → 0,88.
 */
export function fracaoCorrosao(desgastePct: number): number {
  return Math.min(1, Math.max(0, desgastePct / 85));
}

/** Textura procedural de ferrugem (manchas + escorridos), gerada uma vez no navegador. */
function criarTexturaFerrugem(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  // gerador pseudoaleatório com semente fixa: a ferrugem fica igual a cada carregamento
  let semente = 42;
  const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);

  for (let i = 0; i < 420; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 6 + rnd() ** 2 * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tom = 60 + Math.floor(rnd() * 70);
    g.addColorStop(0, `rgba(${tom + 50}, ${tom * 0.45}, ${tom * 0.15}, ${0.55 + rnd() * 0.4})`);
    g.addColorStop(1, 'rgba(90, 40, 15, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // escorridos verticais
  for (let i = 0; i < 140; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const comp = 20 + rnd() * 120;
    const g = ctx.createLinearGradient(x, y, x, y + comp);
    g.addColorStop(0, 'rgba(120, 55, 20, 0.6)');
    g.addColorStop(1, 'rgba(120, 55, 20, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 2 + rnd() * 4, comp);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Geometria do casco: cilindro + dois tampos. */
function Casco({ children, escala = 1 }: { children: React.ReactNode; escala?: number }) {
  const { raio, comprimento } = TANQUE;
  return (
    <group scale={escala}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[raio, raio, comprimento, 64, 1, true]} />
        {children}
      </mesh>
      {[1, -1].map((lado) => (
        <mesh key={lado} position={[(lado * comprimento) / 2, 0, 0]} scale={[0.5, 1, 1]} castShadow>
          <sphereGeometry args={[raio, 48, 24, lado === 1 ? Math.PI / 2 : -Math.PI / 2, Math.PI]} />
          {children}
        </mesh>
      ))}
    </group>
  );
}

export function Tanque({ desgastePct }: { desgastePct: number }) {
  const f = fracaoCorrosao(desgastePct);
  const textura = useMemo(() => criarTexturaFerrugem(), []);
  const cor = useMemo(() => COR_METAL.clone().lerp(COR_FERRUGEM, f * 0.85), [f]);
  const { raio, comprimento, alturaEixo } = TANQUE;

  return (
    <group position={[0, alturaEixo, 0]}>
      {/* casco: cor e rugosidade interpoladas pelo desgaste */}
      <Casco>
        <meshStandardMaterial color={cor} metalness={0.35 - 0.25 * f} roughness={0.38 + 0.55 * f} />
      </Casco>

      {/* manchas de ferrugem, cada vez mais opacas */}
      {f > 0.02 && (
        <Casco escala={1.004}>
          <meshStandardMaterial
            map={textura}
            transparent
            opacity={Math.min(1, f * 1.3)}
            depthWrite={false}
            roughness={0.95}
            metalness={0.1}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </Casco>
      )}

      {/* bocais e válvula de segurança no topo */}
      {[-2, 0.5, 2.4].map((x, i) => (
        <group key={x} position={[x, raio, 0]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[i === 1 ? 0.22 : 0.12, i === 1 ? 0.22 : 0.12, 0.36, 20]} />
            <meshStandardMaterial color="#8d969e" metalness={0.7} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.38, 0]} castShadow>
            <cylinderGeometry args={[i === 1 ? 0.3 : 0.18, i === 1 ? 0.3 : 0.18, 0.06, 20]} />
            <meshStandardMaterial color="#6b737b" metalness={0.7} roughness={0.4} />
          </mesh>
        </group>
      ))}
      <mesh position={[0.5, raio + 0.62, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.1, 0.4, 12]} />
        <meshStandardMaterial color="#c8102e" roughness={0.5} />
      </mesh>

      {/* selas de concreto */}
      {[-comprimento * 0.32, comprimento * 0.32].map((x) => (
        <mesh key={x} position={[x, -alturaEixo / 2 - 0.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.5, alturaEixo - 0.4, raio * 1.6]} />
          <meshStandardMaterial color="#9c9a94" roughness={0.95} />
        </mesh>
      ))}

      {/* escada lateral (traseira) */}
      <group position={[-comprimento * 0.15, -0.2, -raio - 0.15]}>
        {[-0.25, 0.25].map((x) => (
          <mesh key={x} position={[x, -0.4, 0]} castShadow>
            <boxGeometry args={[0.05, alturaEixo + 1.2, 0.05]} />
            <meshStandardMaterial color="#e0b000" roughness={0.6} />
          </mesh>
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} position={[0, -2 + i * 0.4, 0]}>
            <boxGeometry args={[0.5, 0.04, 0.04]} />
            <meshStandardMaterial color="#e0b000" roughness={0.6} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

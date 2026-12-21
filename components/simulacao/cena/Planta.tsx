'use client';
/**
 * Entorno da planta, só com primitivas: piso, dique de contenção, cerca, tubulação,
 * casa de controle, rack de tubos e, ao fundo, guindastes portuários e o mar (ambiente costeiro genérico).
 * Um único tanque, conforme as decisões do projeto.
 */
import { TANQUE } from './Tanque';

const CONCRETO = { color: '#a8a59d', roughness: 0.95 } as const;
const TUBO = { color: '#c9b458', metalness: 0.5, roughness: 0.45 } as const;

function Cerca({ largura, profundidade }: { largura: number; profundidade: number }) {
  const postes: [number, number][] = [];
  const passo = 2.5;
  for (let x = -largura / 2; x <= largura / 2 + 0.01; x += passo) {
    postes.push([x, -profundidade / 2], [x, profundidade / 2]);
  }
  for (let z = -profundidade / 2 + passo; z < profundidade / 2; z += passo) {
    postes.push([-largura / 2, z], [largura / 2, z]);
  }
  const lados: { pos: [number, number]; comp: number; rot: number }[] = [
    { pos: [0, -profundidade / 2], comp: largura, rot: 0 },
    { pos: [0, profundidade / 2], comp: largura, rot: 0 },
    { pos: [-largura / 2, 0], comp: profundidade, rot: Math.PI / 2 },
    { pos: [largura / 2, 0], comp: profundidade, rot: Math.PI / 2 },
  ];
  return (
    <group>
      {postes.map(([x, z], i) => (
        <mesh key={i} position={[x, 1, z]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 2, 8]} />
          <meshStandardMaterial color="#6b7280" metalness={0.6} roughness={0.5} />
        </mesh>
      ))}
      {lados.map((l, i) =>
        [0.4, 1.2, 1.95].map((y) => (
          <mesh key={`${i}-${y}`} position={[l.pos[0], y, l.pos[1]]} rotation={[0, l.rot, 0]}>
            <boxGeometry args={[l.comp, 0.03, 0.03]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.6} roughness={0.5} />
          </mesh>
        )),
      )}
      {/* tela da cerca (semitransparente) */}
      {lados.map((l, i) => (
        <mesh key={`tela-${i}`} position={[l.pos[0], 1.1, l.pos[1]]} rotation={[0, l.rot, 0]}>
          <planeGeometry args={[l.comp, 1.8]} />
          <meshStandardMaterial color="#9ca3af" transparent opacity={0.12} side={2} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Guindaste({ x, z, rot = 0 }: { x: number; z: number; rot?: number }) {
  const cor = { color: '#d9822b', roughness: 0.7 } as const;
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      {[-3, 3].map((dx) =>
        [-2, 2].map((dz) => (
          <mesh key={`${dx}${dz}`} position={[dx, 9, dz]} castShadow>
            <boxGeometry args={[0.6, 18, 0.6]} />
            <meshStandardMaterial {...cor} />
          </mesh>
        )),
      )}
      <mesh position={[4, 18.5, 0]} castShadow>
        <boxGeometry args={[30, 1.2, 1.6]} />
        <meshStandardMaterial {...cor} />
      </mesh>
      <mesh position={[0, 20.5, 0]} castShadow>
        <boxGeometry args={[4, 3, 3]} />
        <meshStandardMaterial color="#e5e7eb" roughness={0.6} />
      </mesh>
    </group>
  );
}

export function Planta() {
  const { raio, comprimento, alturaEixo } = TANQUE;
  const dique = { largura: comprimento + 6, profundidade: raio * 2 + 5 };

  return (
    <group>
      {/* piso */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#8e8b83" roughness={1} />
      </mesh>
      {/* base de concreto do tanque */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[dique.largura, 0.06, dique.profundidade]} />
        <meshStandardMaterial color="#b8b5ad" roughness={0.95} />
      </mesh>

      {/* dique de contenção (mureta baixa) */}
      {[
        { p: [0, 0.3, -dique.profundidade / 2] as const, s: [dique.largura, 0.6, 0.25] as const },
        { p: [0, 0.3, dique.profundidade / 2] as const, s: [dique.largura, 0.6, 0.25] as const },
        { p: [-dique.largura / 2, 0.3, 0] as const, s: [0.25, 0.6, dique.profundidade] as const },
        { p: [dique.largura / 2, 0.3, 0] as const, s: [0.25, 0.6, dique.profundidade] as const },
      ].map((m, i) => (
        <mesh key={i} position={[...m.p]} castShadow receiveShadow>
          <boxGeometry args={[...m.s]} />
          <meshStandardMaterial {...CONCRETO} />
        </mesh>
      ))}

      <Cerca largura={dique.largura + 12} profundidade={dique.profundidade + 12} />

      {/* tubulação: sai do tampo direito, desce e segue até o rack */}
      <group>
        <mesh position={[comprimento / 2 + raio * 0.5 + 0.6, alturaEixo - 0.6, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.15, 0.15, 1.6, 16]} />
          <meshStandardMaterial {...TUBO} />
        </mesh>
        <mesh position={[comprimento / 2 + raio * 0.5 + 1.4, (alturaEixo - 0.6) / 2 + 0.25, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.15, alturaEixo - 0.6 - 0.1, 16]} />
          <meshStandardMaterial {...TUBO} />
        </mesh>
        <mesh position={[comprimento / 2 + raio * 0.5 + 1.4 + 6, 0.4, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.15, 0.15, 12, 16]} />
          <meshStandardMaterial {...TUBO} />
        </mesh>
        {/* válvula */}
        <mesh position={[comprimento / 2 + raio * 0.5 + 3, 0.4, 0]} castShadow>
          <boxGeometry args={[0.4, 0.5, 0.4]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.5} />
        </mesh>
        <mesh position={[comprimento / 2 + raio * 0.5 + 3, 0.85, 0]}>
          <torusGeometry args={[0.22, 0.03, 8, 24]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.5} />
        </mesh>
      </group>

      {/* rack de tubos */}
      <group position={[comprimento / 2 + 14, 0, 0]}>
        {[-6, -2, 2, 6].map((z) => (
          <group key={z}>
            {[-1.2, 1.2].map((x) => (
              <mesh key={x} position={[x, 2, z]} castShadow>
                <boxGeometry args={[0.25, 4, 0.25]} />
                <meshStandardMaterial color="#4b5563" metalness={0.5} roughness={0.6} />
              </mesh>
            ))}
            <mesh position={[0, 4, z]} castShadow>
              <boxGeometry args={[2.7, 0.25, 0.25]} />
              <meshStandardMaterial color="#4b5563" metalness={0.5} roughness={0.6} />
            </mesh>
          </group>
        ))}
        {[-0.8, -0.25, 0.3, 0.85].map((x, i) => (
          <mesh key={x} position={[x, 4.25, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.18, 14, 14]} />
            <meshStandardMaterial {...(i % 2 ? TUBO : { color: '#94a3b8', metalness: 0.6, roughness: 0.4 })} />
          </mesh>
        ))}
      </group>

      {/* casa de controle */}
      <group position={[-comprimento / 2 - 12, 0, 6]}>
        <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[6, 3.2, 4]} />
          <meshStandardMaterial color="#e5e7eb" roughness={0.8} />
        </mesh>
        <mesh position={[0, 3.3, 0]} castShadow>
          <boxGeometry args={[6.4, 0.2, 4.4]} />
          <meshStandardMaterial color="#1e3a8a" roughness={0.7} />
        </mesh>
        {[-1.6, 0, 1.6].map((x) => (
          <mesh key={x} position={[x, 1.9, 2.01]}>
            <planeGeometry args={[1, 0.8]} />
            <meshStandardMaterial color="#93c5fd" metalness={0.3} roughness={0.2} />
          </mesh>
        ))}
      </group>

      {/* galpão ao fundo */}
      <mesh position={[-20, 4, -26]} castShadow receiveShadow>
        <boxGeometry args={[24, 8, 12]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>

      {/* cais, guindastes e mar ao fundo */}
      <mesh position={[0, 0.5, -48]} receiveShadow>
        <boxGeometry args={[200, 1, 10]} />
        <meshStandardMaterial {...CONCRETO} />
      </mesh>
      <Guindaste x={-30} z={-46} />
      <Guindaste x={10} z={-46} />
      <Guindaste x={45} z={-46} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, -130]}>
        <planeGeometry args={[400, 150]} />
        <meshStandardMaterial color="#2f5f73" metalness={0.3} roughness={0.25} />
      </mesh>
    </group>
  );
}

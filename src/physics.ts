// Unidades do mundo simulado: metros e segundos. A camera fica no chao a 350 m dos tubos.
export const G = 9.81;
export const SOUND_SPEED = 343;
export const REF_Z = 350;
export const CAM_HEIGHT = 1.7;

// Regras de bolso da pirotecnia aerea. Altitude e raio da explosao crescem com o calibre.
export const INCH_ALT = 22;
export const INCH_RADIUS = 7.5;
export const MIN_INCH = 3;
// Calibre minimo das bombas de tubo (cakes e roman candles). Um tiro de 1" sobe uns 22 m.
export const MIN_TUBE_INCH = 1;
export const MAX_INCH = 12;

// Arrasto quadratico do casco subindo, por metro. Com ele a subida de um casco de 6" leva uns 5 s.
export const SHELL_DRAG = 0.0022;

// Fator que comprime so a subida do casco. 1 e tempo real, e um 6" leva uns 5 s para chegar la em cima.
export const ASCENT_SPEEDUP = 1;

// Tempo que as estrelas levam para chegar ao raio final da esfera. Cresce com a raiz do raio, porque a
// velocidade de saida das estrelas varia pouco entre calibres. Um 6" (45 m) leva 1,25 s.
export const formationTime = (R: number) => 1.25 * Math.sqrt(R / 45);

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Velocidade inicial para que uma estrela com arrasto k chegue a distancia R em formationTime(R).
// Vem da solucao de dv/dt = -k v^2, onde r(t) = ln(1 + k v0 t) / k.
export const speedForRadius = (k: number, R: number) => (Math.exp(k * R) - 1) / (k * formationTime(R));

// Altura maxima de um casco com velocidade inicial v0 e arrasto quadratico.
export const apexTime = (v0: number, k: number) => Math.atan(v0 * Math.sqrt(k / G)) / Math.sqrt(k * G);
export const launchSpeed = (alt: number, k: number) => Math.sqrt(((Math.exp(2 * k * alt) - 1) * G) / k);

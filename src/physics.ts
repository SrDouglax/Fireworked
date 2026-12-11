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

// A subida real e longa demais para quem acabou de tocar na tela. Esse fator comprime so a subida.
// Use 1 para tempo real. O som continua chegando com o atraso fisico da distancia.
export const ASCENT_SPEEDUP = 2;

// Tempo que as estrelas levam para chegar ao raio final da esfera.
export const FORMATION_TIME = 1.25;

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Velocidade inicial para que uma estrela com arrasto k chegue a distancia R em FORMATION_TIME.
// Vem da solucao de dv/dt = -k v^2, onde r(t) = ln(1 + k v0 t) / k.
export const speedForRadius = (k: number, R: number) => (Math.exp(k * R) - 1) / (k * FORMATION_TIME);

// Altura maxima de um casco com velocidade inicial v0 e arrasto quadratico.
export const apexTime = (v0: number, k: number) => Math.atan(v0 * Math.sqrt(k / G)) / Math.sqrt(k * G);
export const launchSpeed = (alt: number, k: number) => Math.sqrt(((Math.exp(2 * k * alt) - 1) * G) / k);

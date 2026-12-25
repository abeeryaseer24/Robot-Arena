/** What a robot is made of, and the numbers the physics needs from those choices. Metres and kilograms. */
export interface Build { sensors: number; spacing: number; reach: number; motor: MotorId; wheel: number; track: number; battery: BatteryId; tyre: TyreId }
export const MOTORS = {
  n20slow: { name: 'N20, 1:50', about: 'Strong and calm', rpm: 420, stall: 0.071, g: 10 }, n20: { name: 'N20, 1:30', about: 'A good all-rounder', rpm: 720, stall: 0.044, g: 10 },
  n20fast: { name: 'N20, 1:10', about: 'Very fast, weak off the line', rpm: 2100, stall: 0.0155, g: 10 }, tt: { name: 'Yellow TT motor', about: 'Cheap, slow and heavy', rpm: 200, stall: 0.078, g: 30 },
} as const; // speed and torque at 6 V
export const BATTERIES = { aa: { name: '4 × AA', volts: 5.6, g: 96, sag: 0.86 }, lipo2: { name: '2-cell LiPo', volts: 7.6, g: 32, sag: 0.97 }, lipo3: { name: '3-cell LiPo', volts: 11.4, g: 48, sag: 0.98 } } as const;
export const TYRES = { plastic: { name: 'Hard plastic', grip: 0.45 }, rubber: { name: 'Rubber', grip: 0.85 }, silicone: { name: 'Soft silicone', grip: 1.25 } } as const;
export type MotorId = keyof typeof MOTORS; export type BatteryId = keyof typeof BATTERIES; export type TyreId = keyof typeof TYRES;
export const DEFAULT_BUILD: Build = { sensors: 5, spacing: 14, reach: 70, motor: 'n20', wheel: 32, track: 90, battery: 'lipo2', tyre: 'rubber' };
export const SUMO_BUILD: Build = { ...DEFAULT_BUILD, motor: 'n20slow', tyre: 'silicone', reach: 45, sensors: 2, spacing: 80 };
export const MAZE_BUILD: Build = { ...DEFAULT_BUILD, reach: 40, track: 76 };
export function specOf(b: Build, extra = 0) {
  const m = MOTORS[b.motor], p = BATTERIES[b.battery], k = (p.volts * p.sag) / 6, r = b.wheel / 2000, body = 0.075 + extra, mass = body + (2 * m.g + p.g) / 1000 + 0.006 + b.sensors * 0.0015 + b.reach * 0.00012;
  const front = Math.max(0.045, b.reach / 1000), rear = 0.045, halfW = b.track / 2000 + 0.008, gear = 14000 / m.rpm; // a small rotor, geared up
  return { mass, front, rear, halfW, halfTrack: b.track / 2000, wheelR: r, stall: m.stall * k, free: (m.rpm * k * 2 * Math.PI) / 60, grip: TYRES[b.tyre].grip, wheelJ: 2.5e-6 + 9e-9 * gear * gear, load: 0.86, inertia: (mass * ((front + rear) ** 2 + (2 * halfW) ** 2)) / 14, topSpeed: ((m.rpm * k * 2 * Math.PI) / 60) * r };
}
export const specList = (b: Build, extra = 0) => { const s = specOf(b, extra); return [s.mass, s.front, s.rear, s.halfW, s.halfTrack, s.wheelR, s.stall, s.free, s.grip, s.wheelJ, s.load, s.inertia]; };
/** Sideways place of each floor sensor, left first, in metres. */
export const sensorOffsets = (b: Build) => Array.from({ length: b.sensors }, (_, i) => (((b.sensors - 1) / 2 - i) * b.spacing) / 1000);

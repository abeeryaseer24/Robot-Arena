# Robot Arena

Build a small two-wheeled robot, write its control code in the browser, and race it: follow a line, solve a maze, or push a rival out of a sumo ring. Every run is simulated in full and then replayed in 3D, so you can slow it down, scrub back to the mistake and race your own ghost.

## What you can do

- **Write the code.** A `loop(bot)` function runs 200 times a second, as on a real microcontroller. `bot.tune()` makes a slider, `bot.plot()` draws a graph, and errors point at the line.
- **Choose the parts.** Motors and gearing, battery, tyres, wheel size, axle width, number of sensors, their spacing and reach. The 3D robot is rebuilt from the same list the physics uses.
- **Tune by search.** *Find better values* races about a hundred variations and keeps the fastest.
- **Race.** Four line courses or one you draw, sixty mazes, three sumo rivals.

## Run it

Needs Node 24 or newer.

```
npm ci
npm run dev      # http://localhost:5202
npm test         # physics and program checks
npm run build    # static site in dist/
```

The physics is written in Rust and compiled to WebAssembly. The compiled file is in the repository. To change it, install the `wasm32-unknown-unknown` target and run `npm run core`.

## The physics

Rigid robots in the plane, stepped 4000 times a second. DC motors with stall torque, free speed and rotor inertia through the gearbox. Tyres share one friction limit between driving and cornering, and slip when it is exceeded. Reflectance sensors average a 6 mm spot of the printed floor and add noise. Distance sensors trace a ray. Contact is a stiff spring with damping and friction.

The tests check top speed against the motor data, acceleration against the tyre limit, wall contact, tape width, error reporting, and that the starting programs finish every course and maze.

## Limits

- Robots stay flat, so a sumo blade cannot lift anything.
- The battery does not run down.
- Motor figures are typical catalogue values, not measurements.

## Layout

- `core` Rust physics
- `src/model` courses, parts, match runner and starting programs
- `src/views/arena.ts` the page, `src/robot3d.ts` the 3D robot, `src/editor.ts` the code editor

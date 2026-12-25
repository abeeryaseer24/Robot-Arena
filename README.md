# Robot Arena

Build a small two-wheeled robot, write its control code in the browser, and race it: follow a line, solve a maze, or push a rival out of a sumo ring. Then take the controls yourself, in robot soccer or in a drone race over a campus field.

## What you can do

- **Write the code.** A `loop(bot)` function runs 200 times a second, as on a real microcontroller. `bot.tune()` makes a slider, `bot.plot()` draws a graph, and errors point at the line.
- **Choose the parts.** Motors and gearing, battery, tyres, wheel size, axle width, number of sensors, their spacing and reach. The 3D robot is rebuilt from the same list the physics uses.
- **Tune by search.** *Find better values* races about a hundred variations and keeps the fastest.
- **Race.** Seven line courses or one you draw, with crossings, gaps and inverted floors, sixty mazes, three sumo rivals.
- **Drive.** Robot soccer against the computer or a friend, and hand racing against your own program.
- **Fly.** Three drones, three flight modes, air race courses, wind, dusk, an on-board camera and a flight controller you can tune.

Gamepads work, and so do radio transmitters in USB joystick mode. Any stick can be assigned or reversed on the page. There are touch sticks on phones.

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

The quadcopter is a rigid body stepped 2000 times a second, with motor lag, thrust loss at speed, drag, gusts, battery sag, ground effect and contact. Its flight controller is a rate PID with about 11 ms of delay, with levelling and height hold on top.

The tests check that every drone hovers, follows the asked turn rate, shakes when P is too high and falls when a motor stops, and that the computer pilot can race every course. They also check top speed against the motor data, acceleration against the tyre limit, wall contact, tape width, error reporting, and that the starting programs finish every course and maze.

## Limits

- Robots stay flat, so a sumo blade cannot lift anything.
- The battery does not run down.
- Motor figures are typical catalogue values, not measurements.

## Layout

- `core` Rust physics
- `src/model` courses, parts, match runner and starting programs
- `src/views` the pages, `src/robot3d.ts` the 3D robot, `src/editor.ts` the code editor, `src/drone3d.ts` the flying field and `src/pad.ts` controllers

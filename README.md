# Robot Arena

Open it: https://abeeryaseer24.github.io/Robot-Arena/

Fifteen robot labs in the browser. Write the code for a line follower, breed walkers out of muscle and bone, land a rocket on a barge, run a warehouse, or write your name in the sky with nine hundred drones.

| Page | What it does |
|---|---|
| Line following, Maze, Sumo | Write a `loop(bot)` function that runs 200 times a second, choose the parts, tune by search, race |
| RC bots | Robot soccer against the computer or a friend, and racing by hand against your own program |
| Drone racing | Three drones, three flight modes, wind, air race courses and a flight controller you can tune |
| Land a rocket at sea | A 42-metre booster with one swivelling engine, fins, wind and a rocking barge. Computer or you |
| Walk a robot dog | Rigid body on four feet with force sharing, five gaits, rough ground and shoving |
| Balance three sticks | One, two or three sticks on a cart, held up by LQR, with delay and wind |
| Breed a walker | Soft bodies of muscle, bone and jelly evolving on several processor cores |
| Teach cars to drive | Sixty small neural networks bred on a track, with the leader's brain drawn live |
| Map a building in the dark | Laser scan matching and exploration without GPS, beside the real building |
| Program a robot arm | Inverse kinematics: sort parcels from a moving belt, or write a word |
| Run a robot warehouse | Up to 90 robots planning in space and time around each other |
| Cross a Dhaka street | A delivery robot choosing among 150 paths through rickshaws, cars and a cow |
| Fly a drone light show | Up to 1,400 drones forming your word, a flag, the Shaheed Minar, a globe or a helix |

Gamepads work in the drone and RC pages, and so do radio transmitters in USB joystick mode. There are touch sticks on phones.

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

The newer pages have their own checks: sticks recover from a knock, the dog survives a shove in every gait and crosses rough ground, bred walkers go farther than their ancestors, the rocket lands at least 18 times in 20, 46 robots sharing plans deliver more than twice as many shelves as 46 that do not, and the mapping robot ends within 35 cm of its true place in the office and the hall. In the long plain corridors it drifts by about half a metre, up to a metre, because it does not repair old mistakes.

## Limits

- Robots stay flat, so a sumo blade cannot lift anything.
- The battery does not run down.
- Motor figures are typical catalogue values, not measurements.

## Layout

- `core` Rust physics
- `src/model` courses, parts, match runner and starting programs
- `src/views` the pages, `src/robot3d.ts` the 3D robot, `src/editor.ts` the code editor, `src/drone3d.ts` the flying field and `src/pad.ts` controllers

Pictures on the home page are taken by `shots.html?save` while developing.

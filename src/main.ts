import '@fontsource-variable/source-code-pro';
import { frame } from './frame';
import './style.css';
import type { EventId } from './model/arena';
const at = (e: EventId) => () => import('./views/arena').then(m => ({ default: m.arena(e) }));

frame({
  name: 'Robot Arena', about: 'Build robots, write their code, drive them and fly', strip: 'A robotics lab that runs in your browser', foot: 'Your programs, robots and records are saved only in this browser.',
  sections: [
    { id: 'line', name: 'Line following', load: at('line'), notes: {
      how: ['Your loop runs 200 times a second. Between calls the physics takes 20 small steps: battery to motor, motor to wheel, wheel to floor, with tyres that slip when asked for too much.', 'Each floor sensor looks at a spot 6 mm wide on the printed board and returns a slightly noisy darkness.', 'The whole run is worked out first and then replayed, so you can slow it down or drag back to the moment it went wrong.'],
      tries: ['Set Kd to zero and watch the robot wag its tail.', 'Raise the speed until it loses the line, then press Find better values.', 'Fit 1:10 motors and see why gearing matters in tight bends.', 'Draw your own course.'],
      limits: ['The floor is perfectly flat and evenly lit.', 'The battery does not run down during a run.'] } },
    { id: 'maze', name: 'Maze', load: at('maze'), notes: {
      how: ['Eight by eight cells of 18 cm, the size used in micromouse contests. The start is the near left corner and the goal is the blue square.', 'The left hand program follows walls and remembers nothing. Flood fill draws a map as it goes and always steps towards the goal.'],
      tries: ['Run both programs on maze 1 and compare the times.', 'Plot the distance to the left wall and see how the robot centres itself.', 'Change flood fill to keep its map and run back to the start.'],
      limits: ['Distance sensors see a thin ray. Real ones see a cone.', 'Walls do not move when hit.'] } },
    { id: 'sumo', name: 'Sumo', load: at('sumo'), notes: {
      how: ['Two robots in a ring 77 cm across. The first whose centre passes the white rim loses.', 'Pushing force is weight times grip, so tyres and gearing decide a head-on push. Code decides who gets to push from the side.'],
      tries: ['Beat the crate, then the crab, then the bull.', 'Swap silicone tyres for plastic and try to push anything.', 'Raise the search spin and see when the robot turns past its target.'],
      limits: ['Robots stay flat on the floor, so a blade cannot lift the other one.'] } },
    { id: 'rc', name: 'RC bots', load: () => import('./views/rc'), notes: {
      how: ['The same robot physics as the other pages, driven live by you. The ball rolls, bounces off the boards and pushes back on whatever pushes it.', 'The computer player plans one thing at a time: get behind the ball, then drive through it towards your goal.', 'Racing your own program uses the robot and code saved on the line page, on the same course, from the same start.'],
      tries: ['Beat your own program round Hairpins, then go and tune it until it beats you.', 'Pin the ball against the boards and roll it round a defender.', 'Plug in two controllers and play a friend.'],
      limits: ['The ball never leaves the floor.', 'Batteries do not run down in a match.'] } },
    { id: 'drone', name: 'Drone', load: () => import('./views/drone'), notes: {
      how: ['Four motors, each with its own lag, push on a rigid frame 2,000 times a second. Lean the frame and part of the thrust pulls it sideways. That is all flying is.', 'The flight controller is a real one: a PID loop for each axis chases the turn rate you ask for, about 11 ms behind, as filters and motor drivers are.', 'Props push less when air is already rushing through them, the air drags on the frame, the battery sags under load, and flying low adds a little lift.'],
      tries: ['Learn on Easy, then take away the height hold, then the levelling.', 'Raise P until the graph starts to shake, then add D.', 'Set the wind to 8 m/s and watch how far it has to lean to stay put.', 'Let the computer fly the course first and copy its line.'],
      limits: ['Falling through your own prop wash is left out.', 'The airframes are typical of their kind and are not copies of real products.', 'The field is invented.'] } },
  ],
});

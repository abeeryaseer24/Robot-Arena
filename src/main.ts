import '@fontsource-variable/source-code-pro';
import { frame } from './frame';
import { GROUPS, ITEMS } from './items';
import './style.css';
frame({
  name: 'Robot Arena', about: 'Build robots, write their code, drive them and fly', strip: `${ITEMS.length} robot labs, all in your browser`, foot: 'Your programs, robots and records are saved only in this browser.', groups: GROUPS, items: ITEMS,
  hero: async () => ({ lab: (await import('./labs/swarm')).lab, line: 'Nine hundred drones, each finding its own place.' }),
  home: { how: ['Every picture here was taken from the page it opens. Open one and it runs in your own browser.', 'Robots, drones and soft creatures run on physics written in Rust. The programs that control them are real control code, and in three pages it is yours.'], tries: ['Write your name in the sky with the drones.', 'Shove the robot dog until it falls.', 'Leave the walkers breeding while you make tea.'], limits: ['Each page says at the bottom what it leaves out.'] },
});

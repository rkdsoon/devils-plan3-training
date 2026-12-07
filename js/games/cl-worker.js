import { solve, aiMove, genSolvable, genUnsolvable } from './cl-solver.js';

self.onmessage = (e) => {
  const { id, cmd, args } = e.data;
  let result;
  try {
    if (cmd === 'solve') result = solve(...args);
    else if (cmd === 'ai') result = aiMove(...args);
    else if (cmd === 'genSolvable') result = genSolvable(...args);
    else if (cmd === 'genUnsolvable') result = genUnsolvable(...args);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.stack || err) });
  }
};

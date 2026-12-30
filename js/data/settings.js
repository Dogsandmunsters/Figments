/* Numbers a designer may want to change. */
'use strict';
FIG.settings = {
  leftBehindSeconds: 40,      // a busy character left off-screen stays frozen this long, then finishes on his own and comes to find the others
  carrySeconds: [14, 32],     // how long a picked-up object is carried before he gets bored and puts it down
  attention: { filbert: 9, clyde: 6, drizzle: 7 },        // attention span: added to an activity's interest before he gets bored (seconds)
  secondsPerInterest: 1.6,    // one point of interest is worth this many seconds of attention
  likes: {                    // extra interest for the kinds of thing each character enjoys
    filbert: { Sweep: 3, 'Clear Away': 3, 'Clear Up': 3, 'Wash Up': 3, Pour: 3, Wave: 1, 'Water Flowers': 2 },
    clyde: { Read: 3, 'Throw Away': 3, Eat: 3, Drink: 2, 'Play Football': 2, Doze: 1, Ignore: 2 },
    drizzle: { Paint: 3, Slurp: 2, 'Fall In': 2, Sneeze: 2, Dribble: 2, Follow: 2, Pratfall: 1 }
  },
  comeAndSeeAfter: 1.5,       // seconds the screen may be empty before somebody comes to see where the player has got to
  handPatience: 25,           // seconds a character will wait on a hand that isn't moving before he goes his own way
  storyPatience: 9,           // in the story, seconds the hand waits for the player before showing what to do
  storyReturn: 10,            // seconds without orders before an interrupted story carries on
  storyRecall: 30,            // seconds without orders before Filbert, out in the garden, remembers his party and goes home
  temptation: 0.4,            // how often Clyde, tired of carrying something in the garden, slips off to throw it over the wall (0 never, 1 always)
  returnedObjectsEvery: [35, 80],  // seconds between creaks of the garden gate
  mysteryPresentAfter: 25     // free play: seconds with all three indoors before the present arrives
};

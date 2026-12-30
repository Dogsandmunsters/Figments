/* THE CUE TABLE - what characters can do, and what makes them think of it.

   When a character finishes something he looks at every cue on screen (loose objects, whatever he is carrying,
   the other characters, special places, and himself), picks one, then picks one of the actions listed for it.
   Pointing at a cue with the hand does the same without the luck of the draw.

     cue       what he notices
     action    what he does about it (the names are matched to the animations in js/engine/acts.js)
     who       F Filbert   C Clyde   D Drizzle
     *         he can do this while carrying something else
     interest  0-9: how tempting it is, and how long it holds his attention
     only when all of these must be true (the list of conditions is in js/engine/director.js)

   Change a number, delete a line with #, or move a letter, then reload the page. */
'use strict';
FIG.cueTable = `
cue            | action           | who | * | interest | only when
# ------------------------------------------------------------------------------ objects
accordion      | Pick Up          | FCD |   | 3 |
accordion      | Play             | FCD |   | 6 |
cake           | Eat              | FCD | * | 6 | cake clean
cake           | Look At          | F   | * | 2 |
cake           | Dribble          | D   | * | 3 | cake clean
cake           | Clear Away       | F   | * | 9 | cake dribbled
dustpan        | Pick Up          | FCD |   | 2 |
dustpan        | Sweep Up         | F   |   | 9 | soot
dustpan        | Clear Away       | F   | * | 6 | out of place
dustpan        | Clean Path       | D   |   | 6 | outdoors
rod            | Go Fishing       | FCD |   | 6 | outdoors
rod            | Pick Up          | FCD |   | 2 |
rod            | Clear Up         | F   | * | 5 | out of place
flowers        | Pick Up          | FCD |   | 4 |
football       | Pick Up          | FCD |   | 3 | not in play
football       | Play Football    | FCD |   | 7 | outdoors
football       | Paint            | D   | * | 7 | has paint
ball           | Pick Up          | FCD |   | 2 |
ball           | Try To Bounce    | FCD |   | 4 |
gift           | Unwrap           | F   |   | 9 |
gift           | Watch            | CD  | * | 6 |
gift2          | Unwrap           | F   |   | 9 |
gift2          | Watch            | CD  | * | 9 |
key            | Pick Up          | FCD |   | 5 |
key            | Take To Rug      | FCD | * | 8 |
newspaper      | Pick Up          | FCD |   | 2 | paper neat
newspaper      | Read             | C   |   | 7 | paper neat, indoors
newspaper      | Paint            | D   | * | 6 | paper neat, has paint
newspaper      | Clear Up         | F   | * | 6 | paper crumpled
paint          | Pick Up          | FCD |   | 3 |
paint          | Paint            | FCD |   | 5 |
paint          | Slurp            | D   |   | 5 |
teacup         | Drink            | FCD |   | 6 | cup full
teacup         | Splutter         | FC  |   | 6 | cup tapwater
teapot         | Pick Up          | FCD |   | 2 |
teapot         | Pour             | F   | * | 7 | indoors, cup empty
teapot         | Water Flowers    | D   | * | 5 |
can            | Pick Up          | FCD |   | 3 |
can            | Pour in Teacup   | D   | * | 5 | indoors
can            | Water Flowers    | FCD | * | 5 |
can            | Fill             | FCD |   | 3 | indoors
barrow         | Sit              | FCD | * | 5 | barrow free
barrow         | Push             | FCD |   | 6 |
wrapping       | Clear Away       | F   | * | 7 |
# ------------------------------------------------------------------------------ characters
Filbert        | Greet            | CD  | * | 4 |
Filbert        | Watch            | CD  | * | 3 |
Filbert        | Accompany        | CD  | * | 4 |
Filbert        | Follow           | D   | * | 5 |
Clyde          | Greet            | FD  | * | 4 |
Clyde          | Watch            | FD  | * | 3 |
Clyde          | Accompany        | FD  | * | 4 |
Clyde          | Follow           | D   | * | 5 |
Drizzle        | Greet            | F   | * | 4 |
Drizzle        | Watch            | FC  | * | 3 |
Drizzle        | Accompany        | F   | * | 3 |
Drizzle        | Ignore           | C   | * | 5 |
# ------------------------------------------------------------------------------ himself
himself        | Tap Foot         | FCD | * | 3 |
himself        | Pace             | FCD | * | 3 |
himself        | Fall Over        | FCD | * | 1 |
himself        | Stroll           | FCD | * | 4 |
himself        | Doze             | FCD |   | 3 |
himself        | Find Others      | FCD |   | 3 | someone missing
himself        | Wave             | F   |   | 3 |
himself        | Pratfall         | D   |   | 3 |
# ------------------------------------------------------------------------------ special places
pond           | Fish             | FCD |   | 6 | rod about
pond           | Fall In          | D   |   | 5 |
flowerbed      | Pick Flowers     | FCD |   | 5 |
flowerbed      | Sniff            | FCD | * | 4 |
flowerbed      | Sneeze           | D   | * | 5 |
flowerbed      | Paint            | D   | * | 9 | has paint
flowerbed      | Water Flowers    | FCD | * | 9 | has can
flowerbed      | Water Flowers    | D   | * | 9 | has teapot
wall           | Throw Away       | C   | * | 9 | holding something, alone
wall           | Retrieve         | FCD | * | 9 | has rod, things over the wall
wall           | Kick Football    | FCD | * | 9 | has football
fireplace      | Sweep Up         | F   |   | 9 | soot
fireplace      | Light Fire       | FCD |   | 5 | fire out, no soot
door           | Go Outside       | FCD | * | 3 | indoors
door           | Go Inside        | FCD | * | 3 | outdoors
door           | Paint Door       | FCD | * | 9 | has paint
redchair       | Sit Down         | FCD |   | 5 | seat free
greenchair     | Sit Down         | FCD |   | 5 | seat free
bench          | Sit Down         | FCD |   | 4 | seat free
sink           | Wash Up          | F   |   | 6 | dirty plates
`;

/* THE BIRTHDAY STORY. Edit this script to change what happens; no other file needs to be touched.

   SCENE        starts a new scene. A scene begins when everybody has finished the one before.
   FILBERT ...  something Filbert does (also CLYDE, DRIZZLE, OTHERS = Clyde and Drizzle, EVERYBODY).
                Lines for one character happen one after another; different characters act at the same time.
   ... KEEP ... goes on until he is given something else to do, even if that is several scenes later.
   HAND         the player is invited to do something: tap the first, then point at the second.
                If the player does not, the hand moves by itself and shows how (data/settings.js, storyPatience).
   STORY        things that nobody in particular does: MUSIC, WAIT, DROP MYSTERIOUS PRESENT.
   CURTAIN CALL who takes a bow at the end, and in what order. Leave the line out and the game simply carries on.

   The player may break in at any time and do something else altogether. The story then waits, and carries on
   from the same line once Filbert is indoors and nobody has been asked to do anything for a while.
   Every command puts right what it needs first ("GIVE FLOWERS" fetches the flowers if they have wandered off).
   All the commands there are: see the list in js/engine/story.js. */
'use strict';
FIG.storyScript = `

SCENE  Filbert waters the flowers
  FILBERT   KEEP WATERING FLOWERS
  STORY     WAIT 2.5
  HAND      FILBERT TO DUSTPAN

SCENE  He goes to sweep the hearth
  STORY     MUSIC FILBERT
  FILBERT   PUT DOWN CAN
  FILBERT   PICK UP DUSTPAN
  FILBERT   SWEEP HEARTH 3

SCENE  Somebody is at the window
  FILBERT   KEEP SWEEPING HEARTH
  STORY     MUSIC CLYDE
  CLYDE     LOOK IN AT WINDOW
  CLYDE     SAY HELLO

SCENE  Clyde has forgotten to bring a present
  HAND      CLYDE TO FLOWERS

SCENE  Clyde helps himself
  CLYDE     TAKE FLOWERS FROM SILL
  CLYDE     SAY GIGGLE
  CLYDE     LEAVE WINDOW
  CLYDE     GO TO FRONT DOOR
  FILBERT   WAIT 1.5
  FILBERT   PUT DOWN DUSTPAN
  FILBERT   START TO SIT DOWN

SCENE  The doorbell
  CLYDE     RING BELL
  FILBERT   LOOK AT DOOR 1
  FILBERT   OPEN DOOR

SCENE  Many happy returns
  CLYDE     COME IN
  FILBERT   LOOK AT CLYDE 1.2
  FILBERT   SAY HAPPY

SCENE  A present for Filbert
  FILBERT   CLOSE DOOR
  CLYDE     GIVE FLOWERS TO FILBERT

SCENE  Those flowers look familiar
  FILBERT   LOOK AT FLOWERS 1.2
  FILBERT   LOOK AT SILL 1.1
  FILBERT   LOOK AT CLYDE 1.2
  CLYDE     LOOK OUT 1.6
  FILBERT   SAY SIGH

SCENE  Back where they belong
  FILBERT   PUT FLOWERS ON SILL
  CLYDE     SIT IN RED CHAIR

SCENE  Tea
  FILBERT   KEEP WAITING
  HAND      FILBERT TO TEACUP

SCENE  Tea for Clyde
  FILBERT   PICK UP TEACUP
  FILBERT   PUT TEACUP ON TEA TABLE
  FILBERT   LOOK AT CLYDE .7
  CLYDE     SAY YUM

SCENE  Another face at the window
  STORY     MUSIC DRIZZLE
  DRIZZLE   LOOK IN AT WINDOW
  DRIZZLE   WAIT 1.2
  DRIZZLE   LEAVE WINDOW
  DRIZZLE   GO TO FRONT DOOR
  CLYDE     SIP TEA
  FILBERT   WAIT 1
  FILBERT   START TO SIT DOWN

SCENE  The doorbell again
  DRIZZLE   RING BELL
  DRIZZLE   LOOK IN AT WINDOW
  FILBERT   LOOK AT DOOR .8
  FILBERT   LOOK AT CLYDE 1.2
  FILBERT   SAY SIGH
  FILBERT   OPEN DOOR
  CLYDE     PUT DOWN TEACUP
  CLYDE     KEEP READING NEWSPAPER

SCENE  Nobody there
  FILBERT   LOOK LEFT AND RIGHT
  FILBERT   SAY ASK
  FILBERT   CLOSE DOOR
  DRIZZLE   WAIT 3
  DRIZZLE   LEAVE WINDOW

SCENE  Perhaps now he can sit down
  FILBERT   START TO SIT DOWN
  DRIZZLE   GO TO FRONT DOOR

SCENE  And again
  DRIZZLE   RING BELL
  FILBERT   LOOK SHARPLY AT DOOR
  FILBERT   LOOK AT CLYDE 1.2
  FILBERT   OPEN DOOR
  DRIZZLE   BRING PRESENT

SCENE  Drizzle, with muddy feet
  DRIZZLE   STAND IN DOORWAY
  FILBERT   SAY GASP
  DRIZZLE   SAY SIGH
  DRIZZLE   WAIT .5
  DRIZZLE   COME IN WITH MUDDY FEET

SCENE  Oh dear
  FILBERT   CLOSE DOOR
  FILBERT   LOOK AT FOOTPRINTS 1.3
  FILBERT   LOOK AT DRIZZLE 1

SCENE  Drizzle has brought a present
  DRIZZLE   GIVE PRESENT TO FILBERT
  FILBERT   SAY HAPPY
  CLYDE     THROW DOWN NEWSPAPER
  CLYDE     KEEP WATCHING FILBERT

SCENE  It is a ball
  DRIZZLE   KEEP WATCHING FILBERT
  FILBERT   UNWRAP PRESENT
  FILBERT   TOSS BALL
  FILBERT   BOUNCE BALL
  FILBERT   LOOK AT BALL 1.4

SCENE  The cake
  FILBERT   LOOK AT FOOTPRINTS 1
  FILBERT   SAY SIGH
  FILBERT   FETCH CAKE
  FILBERT   PUT CAKE ON TABLE
  CLYDE     SIP TEA
  CLYDE     PUT DOWN TEACUP
  DRIZZLE   WAIT 1.5
  DRIZZLE   SIT IN GREEN CHAIR

SCENE  Everybody likes cake
  CLYDE     LOOK AT CAKE 1.2
  CLYDE     SAY YUM
  DRIZZLE   LOOK AT CAKE 1.8

SCENE  While Filbert's back is turned
  FILBERT   WALK TO DRESSER
  FILBERT   KEEP LOOKING FOR CANDLE
  HAND      CLYDE TO CAKE

SCENE  Just a small slice
  CLYDE     TAKE SLICE OF CAKE
  FILBERT   WAIT 1.5
  FILBERT   FETCH CANDLE

SCENE  Something is missing
  CLYDE     KEEP NIBBLING CAKE
  FILBERT   WALK TO TABLE
  FILBERT   LOOK AT CAKE 1.4
  FILBERT   SAY ASK
  FILBERT   LOOK AT CLYDE 1.6

SCENE  The candle
  FILBERT   PUT CANDLE ON CAKE
  CLYDE     LOOK AT FILBERT 1
  DRIZZLE   STAND BY CAKE

SCENE  The song
  OTHERS    STAND BY CAKE
  FILBERT   WAIT .5

SCENE  Clyde and Drizzle sing
  OTHERS    SING
  FILBERT   KEEP LISTENING

SCENE  Make a wish
  FILBERT   BLOW OUT CANDLE
  FILBERT   SAY HOORAY "Hooray!"
  OTHERS    WAIT 1.8
  OTHERS    CLAP

SCENE  Something at the door
  STORY     DROP MYSTERIOUS PRESENT
  EVERYBODY WAIT .8
  EVERYBODY LOOK AT MYSTERIOUS PRESENT 1.4

SCENE  Who can it be from?
  FILBERT   LOOK AT CLYDE .9
  FILBERT   LOOK AT DRIZZLE .9
  CLYDE     LOOK AT DRIZZLE .9
  CLYDE     LOOK AT FILBERT .9
  DRIZZLE   LOOK AT FILBERT .9
  DRIZZLE   LOOK AT CLYDE .9
  EVERYBODY LOOK AT MYSTERIOUS PRESENT .7

SCENE  Filbert picks it up
  OTHERS    KEEP WATCHING FILBERT
  FILBERT   PICK UP MYSTERIOUS PRESENT
  FILBERT   WALK TO CENTRE
  FILBERT   LOOK AT CLYDE .8

SCENE  The magic bird
  FILBERT   UNWRAP MYSTERIOUS PRESENT

SCENE  Round the room and up the chimney
  EVERYBODY WATCH BIRD

SCENE  Soot
  FILBERT   LOOK AT SOOT 1.5
  FILBERT   SAY SIGH
  CLYDE     SIT IN RED CHAIR
  DRIZZLE   LOOK OUT 1.2
  DRIZZLE   WAVE

SCENE  Something shiny
  OTHERS    KEEP WATCHING FILBERT
  FILBERT   SWEEP UP SOOT

SCENE  The golden key
  FILBERT   KEEP WATCHING KEY
  HAND      FILBERT TO KEY

SCENE  What can it be for?
  FILBERT   PICK UP KEY
  FILBERT   HOLD UP KEY
  CLYDE     WAIT 1
  CLYDE     SAY GOSH "Gosh!"
  DRIZZLE   WAIT 1.7
  DRIZZLE   SAY WOW "Wow!"

CURTAIN CALL  FILBERT, CLYDE, DRIZZLE, RUG

THE END
`;

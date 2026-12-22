# Gullslayer

A 3D arcade surfing game drawn like a Hokusai woodblock print. Launch off the wave, chain sword cuts through gulls,
deflect their dives, jump from wave to wave, and duel the albatross. Three.js, no build step, and no assets apart from the water, which is made from field recordings
(`tools/water.py`; credits in `site/snd/CREDITS.md`).

Run it: `npm start` (any static server pointed at `site` works too).

| File | What it holds |
|---|---|
| `site/js/config.js` | Every tuning number, the stages, goals and sashes. Start here |
| `site/js/wave.js` | The wave shape (shared by physics and shaders), sky, sea, ink and paper pass |
| `site/js/fuji.js` | Fuji-san, painted into a texture once at load |
| `site/js/marks.js` | The timing markers drawn over the game |
| `site/js/physics.js` | Surfing, launching, flying, landing |
| `site/js/rhythm.js` | The beat clock, phrases of gulls, and the timing judgement |
| `site/js/combat.js` | Cuts and deflects on the water, gull behaviour, who attacks when |
| `site/js/boss.js` | The albatross |
| `site/js/tako.js` | The octopus, fought while surfing |
| `site/js/ink.js` | The ink pot: stop the world, cut, sheathe |
| `site/js/destruct.js` | Slices any model along real planes and throws the pieces |
| `site/js/room.js` | The wardrobe: a kotatsu, tea, and Fuji in the snow |
| `site/js/album.js` | Catches your best moments as prints |
| `site/js/rules.js` | Score, breath, stages, gates and boats |
| `site/js/actors.js` | Models, poses and the animation library |
| `site/js/camera.js`, `hud.js`, `input.js`, `audio.js` | As named |
| `site/js/menu.js`, `settings.js` | Main menu, pause and settings, by mouse, keys, touch or gamepad |
| `site/js/bot.js` | Plays the title screen and the tests |

Tests (Python, Playwright, `npm i` first) run with `npm test`. `tests/play.py` plays full runs as a masher and at three levels
of timing. The masher should drown, and flow should grow with accuracy.
`tests/tides.py` plays all five tides and times each step.
`tests/anim.py` draws every sword swing frame by frame.
`tests/deflect.py` presses at set distances from the beat and prints which count.
`tests/gates.py` measures how ridable the gate lines are at different reaction times, `tests/menu.py` walks every menu
route, `tests/sync.py` measures how closely
the rings follow the music, and `tests/sound.py` renders the sea offline and prints its levels.

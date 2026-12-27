# Arcade overhaul review

## Browser captures

The [previous entrance](before.png) comes from the pre-existing test export. The following captures show the rebuilt test game at 844 × 390 in desktop Chromium. Room jumps and a forced result allowed direct comparisons. These captures demonstrate presentation only.

[Home](home.png) · [Entrance](entrance.png) · [Bar](bar.png) · [Dance floor](dance-floor.png) · [Stage](stage.png) · [Results](results.png)

![Cow and Crow entering the venue](entrance.png)

![Enemy attack warnings in the bar](bar.png)

![The dance floor with two enemy roles](dance-floor.png)

## Build and test evidence

Godot 4.7.2 and Bun 1.4.2 produced the following builds.

| Export | Build ID | Content bytes |
| --- | --- | ---: |
| Release | `4bf55bec497173c446779efc8092c3ea62b4ae8b85305f89396269eeb49dd829` | 6,696,833 |
| Test | `6eade2316016ea20fc9e260b99cd9350f5e7c9c3d97f9883365c45e7f953e268` | 10,143,324 |

- `bun run build` and `bun run audit:build` passed. The release contains one pack. Engine bytes are accounted for separately at 39,804,840 bytes.
- `bun run typecheck` passed. `bun run test:godot` passed 172 tests and 3,200 assertions, including the full solo route for each fighter. The route uses normal movement, Light, timed depth dodges, pickups and Specials. The companion starts knocked out. This demonstrates feasibility under deterministic inputs.
- `bun run test:parity` matched all 26 updated checkpoints across 780 frames. Feature 014 records new expected results for altered combat timing and framing, retaining the original initial states and inputs. Prior checkpoints remain in place.
- `bun run test:blender` passed all 38 tests when nested Blender processes could run normally.
- `bun run test:platform` passed 150 of 151 tests. The existing deployment removal test supplied a mismatched hostname without a review file. The CLI reported the missing review first. Deployment code was outside the scope of this change.
- `bun run test:e2e:release` passed three applicable Chromium checks and two WebKit checks. The LAN-specific test runs only in Chromium and the diagnostics case requires a separate diagnostics build.
- Desktop Chromium review covered phone-sized viewports at 667 × 375, 844 × 390 and 915 × 412. The final screenshots above use the revised marker heights and menu layouts.

## Browser coverage

The initial Playwright process ended early. Across the initial run and targeted batches, the latest result for each of the 194 Godot browser cases was 187 passing and seven WebKit-specific skips. This includes 97 Chromium passes and 90 WebKit passes. The skipped checks use Chromium touch injection or offline emulation. The release checks are separate.

The first batches used the intermediate test build `79c2c4162843dd95a632dbd8d6ce9d82bf720f83d88d0555fb46f942432de3f0`. The final build covered all 12 pairings in both browsers, input, reduced motion, offline cache, and outstanding cases. The tests used the repository’s Playwright configs with isolated review outputs, local ports and a temporary WebKit copy containing libavif, libgav1 and libyuv. Earlier review artifacts were left untouched.

## Remaining acceptance

Desktop results do not establish physical phone frame rates or player preference.

On iPhone 12 Safari and Pixel 6 Chrome, record OS and browser versions, build ID, frame pacing, stalls and sustained performance through the busiest encounter. Test simultaneous touches, cancellation, interrupted play, explicit resume, retry, safe areas, low motion, muted play and a cold cached run in browser and installed modes. Target 60 fps with a minimum of 30 fps.

Run the five-player PRD checks before accepting responsiveness, readability or first-win timing. Ask for separate control and readability ratings. The scripted solo route is faster than the proposed three-to-five-minute first-win target.

# POH check of the simulator aircraft (2026-12-05)

Branch sim-poh. Every book figure below has a source URL from the sources list. A figure with no source is marked UNVERIFIED and is a simulator value. Nothing here is a substitute for the real POH of a specific airplane.

Important caveat about the record: the first pass of sourcing was lost when the working context was reset, and the sources were re-fetched afterwards. Figures that the re-fetch could not reproduce are listed as UNVERIFIED even where the sim was already changed to them in the first pass. Do not read "UNVERIFIED" as "wrong"; read it as "no URL on file".

## Method

Headless test flights with the sim physics loaded in Node (v2/sim-core.js, sim-jsb.js, sim-types.js, sim-multi.js, no browser), scripted pilot: 1 g power-off stall deceleration at max gross, speed-hold climbs at the book Vy, altitude and speed hold cruise at the book power, brakes-release takeoff roll to liftoff, and a steady full-rudder sweep for 310 Vmc. "Base" is the code before this work (git HEAD at the start of the task); "Final" is this branch. Stall speeds are compared as KCAS because the books publish KCAS. Differences are sim minus book, in percent. Verdict: OK is within 5 percent, WATCH is 5 to 10, OFF is above 10.

## Sources

- S1 C182T Pilot's Information Manual (CAP copy): https://kerrville.cap.gov/media/cms/C182T_PIM_NAV_III_40A06356D07A3.pdf
- S2 EASA TCDS EASA.IM.A.052, Cessna 182S, 182T, T182T: https://www.easa.europa.eu/en/downloads/7421/en
- S3 T182 (1982 Turbo Skylane) POH, CAP copy: https://kerrville.cap.gov/media/cms/t182_1982_C485735A156A4.pdf
- S4 Cessna Turbo Skylane page (Textron): https://cessna.txtav.com/turbo-skylane
- S5 Plane and Pilot T182T: https://www.planeandpilotmag.com/article/cessna-t182t-skylane-2
- S6 PPRuNe C182RG V-speed table (club airplane, 2004 post, secondary): https://pprune.org/flying-instructors-examiners/127690-powers-speeds-c182rg.html
- S7 GlobalAir R182 RG page (aggregator, secondary): https://www.globalair.com/aircraft-specifications/cessna/cessna-r182-rg-specifications/782
- S8 AOPA aircraft guide Cessna 310R: https://aopa.org/go-fly/aircraft-and-ownership/aircraft-guide/aircraft/cessna-310r
- S9 EASA TCDS DHC-6: https://www.easa.europa.eu/en/downloads/7070/en
- S10 PPRuNe Twin Otter speeds (Series 300, 12,500 lb): https://www.pprune.org/4916627-post4.html
- S11 GlobalAir DHC-6-300 page (aggregator, secondary): https://www.globalair.com/aircraft-specifications/de-havilland/twin-otter-dhc-6-300-specifications/1088
- S12 AOPA Cessna 182 fact sheet (one table for the 182 line): https://www.aopa.org/go-fly/aircraft-and-ownership/aircraft-fact-sheets/cessna-182

Blocked or unreachable: Wikipedia (proxy), AOPA 172S guide (permission not granted), Scribd 310 manual (no text returned), curl (proxy 403).

## Cessna 182T (sim c182, gross 3,100 lb)

| Item | Book | Source | Sim base | Sim final | Diff final | Verdict |
|---|---|---|---|---|---|---|
| Vne KIAS | 175 | S1, S2 | 175 | 175 | 0% | OK |
| Vno KIAS | 140 | S1, S2 | 140 | 140 | 0% | OK |
| Va KIAS at 3,100 lb | 110 | S1, S2 | 110 | 110 | 0% | OK |
| Vfe KIAS full flap | 100 | S2 (S1 steps 140/120/100 by flap angle) | 85 on the ASI | 100 | 0% | OK, corrected |
| Best glide KIAS at 3,100 lb | 76 | S1 | 76 | 76 | 0% | OK |
| Stall flaps up KCAS | 54 | S1 | 55.3 IAS | 55.2 | +2% | OK |
| Stall flaps down KCAS | 49 | S1 | about 52 IAS (CAS higher) | 50.2 | +2% | OK |
| Rate of climb sea level, fpm | 924 | S1, S12 | 840 | 924 | 0% (base -9%) | OK, corrected |
| Takeoff ground roll, ft | 795 | S1, S12 | 809 | 757 | -5% (base +2%) | OK edge |
| Cruise TAS 80% at 7,000 ft | 145 | S1 | 151.7 (at 6,000 ft, 23 in) | 142.9 (6,000 ft, 23 in, 79%) | -1% | OK |
| Max gross lb | 3,100 | S1, S2 | 3,100 | 3,100 | 0% | OK |
| Usable fuel gal | 87 | S1 | 87 | 87 | 0% | OK |
| Ceiling ft | 18,100 | S1 | not measured | not measured | | UNVERIFIED in sim |
| Vx, Vy KIAS | no value in S1 excerpt | | 63, 78 | 65, 80 | | UNVERIFIED (earlier-session value) |
| Vso, Vs1 KIAS (ASI arcs) | 41, 51 | earlier session, URL not on file | 49, 54 | 41, 51 | | UNVERIFIED (S1 gives KCAS only in the excerpt) |

## Cessna R182 RG (sim c182rg)

| Item | Book | Source | Sim base | Sim final | Diff final | Verdict |
|---|---|---|---|---|---|---|
| Vy KIAS | 88 | S6 | 83 | 88 | 0% | OK, corrected, secondary |
| Vx KIAS | 64 | S6 | 63 | 64 | 0% | OK, corrected, secondary |
| Best glide KIAS 3,100 lb | 80 | S6 | 80 | 80 | 0% | OK, secondary |
| Vfe KIAS | 95 (flaps 20 to 40), 140 (flaps 0 to 10) | S6 | 95 | 95 | 0% | OK, secondary |
| Va KIAS 3,100 lb | 112 | S6 | 112 | 112 | 0% | OK, secondary |
| Approach KIAS | 70 | S6 | 70 | 70 | 0% | OK, secondary |
| Rate of climb fpm | 1,040 | S7 (aggregator, no model year) | 944 at 88 KIAS | 1,133 | +9% | WATCH, source weak |
| Takeoff distance ft | 820 or 1,570 (two pages disagree, conditions unstated) | S7, GlobalAir 182 RG page | 809 | 754 | not comparable | UNVERIFIED |
| Cruise | 140 KIAS-ish at 22 in, 2,100 rpm in a club airplane | S6 | 151 TAS at 75% | 152 TAS at 75% | not comparable | UNVERIFIED |
| Vso, Vs1 KIAS | S6 says 37 and 42, which disagrees with the 54 and 49 KCAS family figures | S6 | 50, 54 | 42, 51 | | UNVERIFIED, source conflict |
| Vne, Vno, Vle, Vlo | 182, 143, 140, 140 in sim | none on file | 197, 160, 140, 140 | 182, 143, 140, 140 | | UNVERIFIED (earlier-session value) |

## Cessna T182T (sim t182)

| Item | Book | Source | Sim base | Sim final | Diff final | Verdict |
|---|---|---|---|---|---|---|
| Vne, Vno, Va, Vfe KIAS | 175, 140, 110, 100 | S2 (T182T) | 175, 140, 110, 100 | 175, 140, 110, 100 | 0% | OK |
| Stall flaps up, down KCAS | 54, 49 | S5, S3 (1982 model) | 55.7 IAS | 55.8 CAS | +3% | OK |
| Rate of climb fpm | 1,040 (S4), 1,060 (S5), 965 (S3, 1982 model) | S4, S5, S3 | 922 | 1,040 | 0% vs S4 | OK, corrected |
| Takeoff ground roll ft | 775 (S4), 790 (S3, S5) | S4, S3, S5 | 821 | 757 | -2% to -4% | OK |
| Cruise 75% 10,000 ft TAS | 145 | S3 | 150 | 145 | 0% | OK, corrected |
| Cruise 75% 15,000 ft TAS | 151 | S3 | 156.5 | 152.7 | +1% | OK, corrected |
| Fuel flow 75% 10,000 ft | 14.2 gph, derived from TAS and NMPG in S3, not printed | S3 | 13.2 | 13.2 | -7% | WATCH, derived figure |
| Best rate, angle KIAS | 87 and 73 (S3, 1982 T182); sim marker shows 80 and 63 | S3 | 80, 63 | 80, 63 | -8%, -14% | WATCH, markers left, model year differs |
| Max gross lb | 3,100 | S2, S4 | 3,100 | 3,100 | 0% | OK |
| Full flap minimum speed | sim elevator limited at 44.8 IAS | measured | | | | known shortfall |

## Cessna 310 (sim c310, gross 4,830 lb in the sim)

The sim airplane is a 260 hp per engine 310 at 4,830 lb. The only 310 source retrieved is the 310R (5,500 lb, 285 hp class), so most numbers are not like for like. Only Vmc rests on a marker figure.

| Item | Book | Source | Sim base | Sim final | Diff | Verdict |
|---|---|---|---|---|---|---|
| Vs1, Vso KIAS (310R, 5,500 lb) | 79, 72 | S8 | 71.6 clean at 4,830 lb | 73 clean, 64 full (CAS 78.5, 67) | scaled by sqrt weight to 4,830 lb gives 74 and 67.5: -1%, -5% | OK, WATCH |
| Vne KIAS | 223 (310R) | S8 | 194 | 215 | -4% | OK, different variant |
| Rate of climb fpm | 1,662 at 5,500 lb | S8 | 1,354 | 1,801 at 4,830 lb | not comparable (lighter, different engines) | UNVERIFIED |
| Takeoff ground roll ft | 1,335 at 5,500 lb | S8 | not measured | 1,501 at 5,498 lb | +12% | OFF, different engines, left |
| Vmc KIAS | 81 (sim marker), physics sweep 82 | no 310 POH URL on file | about 76 | about 82 | +1% | UNVERIFIED value, physics now agrees with marker |
| Vyse, Vxse, Vsse, Vno, Vx | 107, 93, 92, 183, 85 in sim | none on file | 106, 93, 90, 175, 89 | 107, 93, 92, 183, 85 | | UNVERIFIED |
| Service ceiling ft | 19,750 | S8 | not measured | not measured | | UNVERIFIED in sim |
| Cruise | S8 says just over 190 KT | S8 | 161.7 at 71% 7,500 ft | 184.3 | -3% | OK vs a loose statement |
| Single engine rate of climb | not found | | | 425 to 488 at 100 to 115 KIAS | | UNVERIFIED |

## DHC-6 Twin Otter Series 300 (sim dhc6, gross 12,500 lb)

| Item | Book | Source | Sim base | Sim final | Diff final | Verdict |
|---|---|---|---|---|---|---|
| Vmca KIAS | 64 | S9, S10 | 64 | 64 | 0% | OK |
| Vne KIAS (Vmo at sea level) | 166 | S9 | 170 | 166 | 0% | OK, corrected |
| Va KIAS | 132 | S9 | 130 | 132 | 0% | OK, corrected |
| Vfe KIAS | 103 (flaps 0 to 10), 93 (flaps 11 to 37) | S9 | 100, 93 | 103, 93 | 0% | OK, corrected |
| Vy KIAS | 100 | S10 | 100 | 100 | 0% | OK |
| Vx KIAS | 87 | S10 | 80 | 87 | 0% | OK, corrected |
| Vyse KIAS | 80 (flaps 10) | S10 | 95 | 80 | 0% | OK, corrected |
| Stall flaps up, landing KIAS | 73, 56 | S10 | 70, 58 | 73, 56 (sim measured 74.5 clean) | +2% | OK, corrected |
| Max gross lb | 12,500 | S9, S11 | 12,500 | 12,500 | 0% | OK |
| Rate of climb fpm | 1,440 (S11, conditions unstated) | S11 | 1,309 | 1,383 | -4% | OK |
| Cruise TAS | normal 175, max 170 at unstated altitude | S11 | 167 at 5,000 ft | 174 at 5,000 ft, 181 at 10,000 ft | -1% to +3% | OK |
| Single engine rate of climb fpm | 300 | S11 | not measured here | not measured here | | UNVERIFIED, earlier run low |
| Takeoff ground roll | balanced field length 2,700 ft only, not a ground roll | S11 | | 1,013 to 1,137 ft | not comparable | UNVERIFIED |
| Fuel burn | none found | | | 129 to 133 gph | | UNVERIFIED |

## Cessna 172S spot check (sim c172, calibrated JSBSim c172p, left alone)

No 172S source URL was retrieved after the context reset. The sim values (clean stall 51.2 KIAS, ground roll 795 ft, climb 774 fpm at 74 KIAS, cruise 117.7 TAS at 2,000 ft 2,550 rpm, 114 KIAS) are UNVERIFIED against a book here. The earlier-session note records the clean stall about 7 percent above book and the ground roll about 17 percent short; those percentages were not reproduced and carry no URL. The 172 code path is unchanged (a proposed vs0 and position error change for the 172 was reverted at merge because it had no source), and ft1 reports TOTAL ERRORS 0.

## What changed

Physics (sim-multi.js, sim-core.js): per-type `clmax` (lift near stall, clean and full flap), `cdExtra` and `cdK` (drag trims fit to the book climb and cruise), `pe` (ASI position error near the stall), engine `fm` (static thrust, 182 family 0.45 to 0.47), engine `bsfc` (default 0.45), and D and L exposed in `s.aero`. 310 rudder throw 18 to 17.
V-speed markings (sim-types.js): 29 values changed across the five non-172 types (182T 5, R182 7, T182 3, 310 7, DHC6 7). Counted in the "Sim base" and "Sim final" columns.
Lessons (sim-lessons.js): lxv182, vmc310, eft310, ase6 text and scripted tracks updated to the new speeds.

## Not verified, list

R182 climb, takeoff and cruise (weak aggregator figures only), R182 stalls and Vne, Vno, Vle, Vlo (no URL), 182T Vx, Vy and the ASI arc stall values (no KIAS source in the excerpt), T182T Vx and Vy markers (1982 model gives 87 and 73), 310 everything except what S8 gives for the 310R, 310 Vmc and single-engine speeds, DHC-6 single-engine climb, ground roll and fuel burn, 172S in full, all service ceilings except the 182 (S1, S12) and 310R (S8) values, and all fuel burns except the derived T182 figure.

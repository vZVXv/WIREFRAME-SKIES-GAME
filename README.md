# Wireframe Skies — Tactical Arcade Flight Combat Game

> **Early Access (BETA v3.0.0)** — actively in development. Features, balance, visuals, and translations continue to evolve.

A browser-based **tactical combat flight action** game inspired by the *Ace Combat* series, built in a minimalist glowing wireframe style with custom WebGL2 rendering and procedural Web Audio.

Originally forked from the reactive live wallpaper **[Wireframe Skies](https://github.com/wladbelsky/wireframe-skies)** by **wladbelsky**, this project has been extensively rebuilt and expanded into a full playable air combat simulator — while still preserving a **Wallpaper Mode** with autopilot.

## Play Now

- **[▶ Play in Browser](https://vzvxv.github.io/WIREFRAME-SKIES-GAME/)**

<!-- Optional: add 2-3 gameplay screenshots to a /screenshots folder and uncomment below
![Combat over the coast](screenshots/combat.jpg)
-->

## Key Features

- **12 Playable Aircraft & Blueprint Hangar** — *F-16C Viper, Mirage 2000-5, JAS 39 Gripen, MiG-31B Foxhound, F-22A Raptor, Su-35S Flanker, Su-57 Felon, ASF-X Shinden II, F-35A Lightning II, A-10C Thunderbolt II, F-117A Nighthawk,* and *B-2A Spirit*, each with unique flight specs, cannons, and 1–5 hardpoint slots.
- **12 Weapons & Ordnance Cam** — Guided A2A/A2G missiles (*AIM-9X, AIM-120, QAAM, 4AAM, AGM-65, LAGM*), free-fall bombs with ground **CCIP** sight (*MK-82, FAB-500, CBU-87, FAEB*), rocket pods (*RKTL*), and a Tactical Laser (*TLS*). Hold **RMB** or **Space** after launch to follow your missile or bomb to impact while autopilot levels your jet.
- **Progression & Passive Tuning** — Earn XP, level up your pilot profile, unlock aircraft, weapons, and **9 passive tuning mods** (3 slots per aircraft) in the Tech Tree with free point respec.
- **Aerodynamic Flight Model** — Transonic vapor cones and sonic booms (Mach 0.8–1.0+), G-LOC blackout and negative-G redout, stalls, spins with rudder recovery, and localized subsystem damage (wing roll pull, engine thrust loss, HUD glitches).
- **3D Wireframe Cockpit & 5 Cameras** — Chase, Close, Tactical, Cinematic, and a full **3D Cockpit** with live System, Weapon, and Radar MFDs, animated stick/throttle, Free Look, and Target Padlock.
- **Wingman AI & Rival Squadrons** — Command your Strider wingmen via a dual-half radial wheel (**AI Orders** + **Formations**), shake off Level 3+ rival tail-hunters through procedural 3D **Evasion Corridors**, and battle **9 Super-Bosses** (*Arsenal Bird, Aigaion, Hresvelgr, SOLG, Stonehenge, Excalibur, Land Battleship, Scinfaxi/Hrimfaxi, Alicorn,* and Super-Aces).
- **Procedural Audio & Dynamic Weather** — Real-time Web Audio jet turbines, afterburner roar, sonic booms, flybys, radio cues, and weather transitions from Clear to Thunderstorms.
- **Built-in Codex & 3 Languages** — Interactive Training Guide, 3D Wireframe Encyclopedia (Enemies & Allies), customizable color palettes, and full localization in **Russian**, **English (US)**, and **Kazakh (Қазақша)**.

## Controls

| Input | Action |
|---|---|
| **Mouse** | Aim & steer (*Mouse Expert 6-DOF* by default, or *Mouse Arcade* instructor in Settings) |
| **W / S** · **A / D** · **Q / E** | Pitch · Roll · Yaw / Spin recovery |
| **Shift** · **Ctrl / Z** · **Mouse Wheel** | Afterburner (135%) · Airbrake · Smooth throttle |
| **LMB** | Fire nose cannon (always ready) |
| **1 – 5** | Select hardpoint weapon slot |
| **RMB / F / Enter** *(Hold)* | Launch missile / special *(Hold for Missile Cam)* |
| **Space** *(Hold)* | Drop bomb when selected *(Hold for Bomb Cam)* |
| **X** | Deploy flares (countermeasures) |
| **TAB** *(Hold)* | Dual radial wingman command wheel (AI left / Formation right) |
| **MMB / T** | Lock target under crosshair / cycle target |
| **C** · **Alt / `` ` ``** · **V** | Switch camera · Free Look · Target Padlock |
| **M** · **G** · **N** | Radar range · Pitch ladder · Mute audio |
| **Esc / P** | Pause menu |

## Modifications from the Original Project

This project is a heavily modified derivative of [wladbelsky/wireframe-skies](https://github.com/wladbelsky/wireframe-skies), developed and modified by **ZVX** (2026):

- Converted from a passive reactive wallpaper into a full playable flight combat game with aerodynamic physics, HUD, 3D cockpit, and mouse/keyboard controls.
- Added 12 playable aircraft, blueprint Hangar, Tech Tree progression, 12 weapons, passive tuning system, evasion corridors, and procedural Web Audio SFX.
- Replaced the external Three.js runtime with a lightweight custom WebGL2 engine (`js/engine.js`) and added dual-quality chunked terrain/water shaders.
- Added full UI/HUD localization (**Russian**, **English (US)**, **Kazakh**), an interactive Training Guide, and a 3D Encyclopedia.

## Credits & License

- **Game version & design:** **ZVX** ([Twitch](https://www.twitch.tv/vzvxv)) (2026)
- **Original wallpaper:** **wladbelsky** — [Wireframe Skies](https://github.com/wladbelsky/wireframe-skies) (visual style, procedural terrain concept, and base air combat scene)

This program is free software: you can redistribute it and/or modify it under the terms of the **GNU General Public License v3.0** as published by the Free Software Foundation. It is distributed in the hope that it will be useful, **without any warranty** — see [LICENSE.md](LICENSE.md) for full details.

---
*Not affiliated with any game publisher.*

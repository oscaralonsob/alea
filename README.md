# Alea

A territory conquest game decided by dice. Every territory starts as its own
empire, and neighbours fight one battle at a time until only one empire is left.

The first map is Spain, with its 8,131 municipalities.

## Status

In development. [Play it here](https://oscaralonsob.github.io/alea/): press Battle to
play the next one, move through the past ones, or choose a town to see who it can fight. The game is not
saved yet, so reloading the page starts a new one.

## Run it on your computer

    python3 -m http.server 8000    # then open http://localhost:8000
    npm test                       # needs Node.js 22, nothing to install

## Rules

1. Every territory starts as an independent empire. The empire keeps that name
   for the whole game, even if it loses the territory where it started.
2. Each turn, an attacking territory is picked at random among those with at
   least one neighbour that belongs to another empire.
3. The defender is picked at random among those neighbours, using the weight of
   each connection (see below).
4. Both sides roll 3 dice. The highest total wins, and the defender wins ties.
5. If the attacker wins, the defending territory passes to its empire. Only that
   territory changes hands. If the attacker loses, nothing changes.
6. The game ends when one empire owns every territory.

Planned: 3 to 5 dice depending on population, bonus conquest rules, a possible
penalty for failed attacks, and letting players choose who fights.

## Neighbours

Two territories are neighbours if any of these is true:

- **Border:** they share a border line on the map.
- **Shared land:** they both touch the same area that belongs to no single
  municipality, such as Bardenas Reales. These areas cannot be conquered.
- **Link:** they are joined by a sea route, a bridge or an enclave link from a
  hand-written list.

### Connection weight

Borders and shared land always weigh 1. For links, the weight drops with the
distance in km:

    weight = min(1, (20 / distance)²)

A long sea route is therefore very unlikely while a territory still has enemies
next to it, and becomes the way out when it has none left.

### Links in the Spain map

| Area | Links |
|---|---|
| Balearic Islands – mainland | Palma – Barcelona, Palma – València, Eivissa – Dénia |
| Between Balearic Islands | Palma – Eivissa, Alcúdia – Ciutadella, Eivissa – Formentera |
| Canary Islands – mainland | Las Palmas – Cádiz, Santa Cruz de Tenerife – Huelva |
| Between Canary Islands | Santa Cruz de Tenerife – Agaete, Las Palmas – Pájara, La Oliva – Yaiza, Arona – San Sebastián de la Gomera, Arona – Santa Cruz de la Palma, Arona – Valverde |
| North Africa | Ceuta – Algeciras, Melilla – Málaga, Melilla – Almería |
| By land | A Illa de Arousa – Vilanova de Arousa, Llívia – Puigcerdà |

## Replay

Every battle is stored as an event: attacker, defender, dice and winner. The
state of the map is always the result of replaying those events in order, so any
battle can be recreated.

## Project structure

Plain JavaScript modules, with no framework and no build step.

| Folder | Responsibility |
|---|---|
| `src/domain/` | Territories, empires, battles and rules. Knows nothing about Spain, files or the screen. |
| `src/infrastructure/` | Loading maps and saving games. |
| `src/ui/` | Map, dice and controls. |
| `maps/spain/` | Map data and links for Spain. |
| `tests/` | Tests for the rules and the map. |

## Map data

Map from [es-atlas](https://github.com/martgnz/es-atlas) (MIT), based on data
from the Instituto Geográfico Nacional (CC BY 4.0).

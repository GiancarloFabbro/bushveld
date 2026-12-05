// Bushveld rules for Vircon32 — shared definitions.
// The rules code (defs.h, core.h, engine.h, trace.h) compiles both with the Vircon32 C
// compiler and natively (MSVC in C++ mode, BV_NATIVE defined) so it can be tested against
// the JavaScript game at full PC speed. Hence the ARR() macro: Vircon32 C declares arrays
// as "int[ 3 ] a", standard C as "int a[3]". Other Vircon32 C limits to respect here:
// no ?: operator, no unsigned, no typedef, no recursion needed, and big arrays stay global.
#ifndef BV_DEFS_H
#define BV_DEFS_H

#ifdef BV_NATIVE
  #define ARR(type, name, n) type name[n]
  #define TEXT const char*
#else
  #define ARR(type, name, n) type[ n ] name
  #define TEXT int*
#endif

#define NONE -1

// order matches HAB_KEYS / ANIMAL_KEYS in js/core.js
#define HAB_SAVANNA 0
#define HAB_FYNBOS  1
#define HAB_KAROO   2
#define HAB_FOREST  3
#define HAB_WETLAND 4
#define HAB_COUNT   5

#define ANIMAL_LION     0
#define ANIMAL_ELEPHANT 1
#define ANIMAL_RHINO    2
#define ANIMAL_LEOPARD  3
#define ANIMAL_BUFFALO  4
#define ANIMAL_COUNT    5

// order matches SIGHT_KEYS in js/core.js (first six are patterns, last five corridors)
#define SIGHT_BIGFIVE     0
#define SIGHT_REFUGE      1
#define SIGHT_PREDATOR    2
#define SIGHT_GATHERING   3
#define SIGHT_CONSERVANCY 4
#define SIGHT_HERDS       5
#define SIGHT_RIVER       6
#define SIGHT_BLOOM       7
#define SIGHT_PLAINS      8
#define SIGHT_KAROO       9
#define SIGHT_FOREST      10
#define SIGHT_COUNT       11
#define SIGHT_PATTERNS    6

#define CARD_A 0
#define CARD_B 1
#define CARD_C 2

#define LEVEL_EASY   0
#define LEVEL_NORMAL 1
#define LEVEL_HARD   2

#define SEASON_LEN   5
#define SEASONS_PER_GAME 4
#define TURNS        20
#define MAX_PLAYERS  4
#define BOX_TILES    85
#define START_TILES  15
#define TOKENS_PER_ANIMAL 20
#define TOKEN_BAG_MAX 100
#define MARKET_SIZE  4

// boards live on a 64x64 grid of axial cells (q, r in -32..31); tiles never get near the edge
#define GRID_SIZE  64
#define GRID_HALF  32
#define GRID_CELLS 4096
#define MAX_TILES  96
#define CELL(q, r) ((((r) + GRID_HALF) * GRID_SIZE) + (q) + GRID_HALF)
#define CELL_Q(c)  (((c) % GRID_SIZE) - GRID_HALF)
#define CELL_R(c)  (((c) / GRID_SIZE) - GRID_HALF)

#endif

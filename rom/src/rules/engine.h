// Bushveld rules — port of js/engine.js: game setup, market, turn flow and bots.
// Bot values are milli-points (whole numbers), exactly as in the JavaScript.
#ifndef BV_ENGINE_H
#define BV_ENGINE_H

#include "core.h"

#define PHASE_CHOOSE 0
#define PHASE_TILE   1
#define PHASE_TOKEN  2
#define PHASE_CHASE  3
#define PHASE_OVER   4

#define EVENT_CHASE    0
#define EVENT_SEASON   1
#define EVENT_SIGHTING 2
#define MAX_EVENTS     8

struct game_t
{
    int n;                 // players
    bool shared;           // one shared reserve
    int seed;
    int rs;                // RNG state (JS g.rs)
    ARR( int, cards, ANIMAL_COUNT );
    ARR( int, levels, MAX_PLAYERS );
    ARR( bool, bots, MAX_PLAYERS );
    int turns_per_player;

    ARR( int, tile_bag, BOX_TILES );
    int tile_bag_n;
    ARR( int, token_bag, TOKEN_BAG_MAX );
    int token_bag_n;
    ARR( int, market_tile, MARKET_SIZE );    // box tile id or NONE
    ARR( int, market_token, MARKET_SIZE );   // animal or NONE

    ARR( int, seasons, SEASONS_PER_GAME );   // habitat of each season, in calendar order
    ARR( int, sightings, 3 );                // the three Sightings in play
    ARR( int, claim_n, 3 );                  // claims per Sighting, in claim order:
    ARR( int, claim_p, 3 * MAX_PLAYERS );    //   [ s*4 + j ]
    ARR( int, claim_turn, 3 * MAX_PLAYERS );
    ARR( int, claim_round, 3 * MAX_PLAYERS );

    ARR( int, badges, MAX_PLAYERS );
    ARR( int, turns, MAX_PLAYERS );
    ARR( int, season_pts, MAX_PLAYERS * SEASONS_PER_GAME );
    ARR( board_t, boards, MAX_PLAYERS );     // shared reserve uses boards[ 0 ] for everyone

    int current;
    int phase;
    bool finished;

    // this turn (JS g.ts)
    bool ts_overpop_used;
    int ts_tile;           // box tile id
    int ts_token;          // animal or NONE
    int ts_tile_idx;
    int ts_token_idx;
    bool ts_badge_pick;
    int ts_placed;         // cell of the placed tile
    int ts_settled;        // cell of the settled animal

    // what happened at the end of the last turn (JS g.events)
    int ev_count;
    ARR( int, ev_type, MAX_EVENTS );
    ARR( int, ev_a, MAX_EVENTS );    // season index / Sighting key / chased animal
    ARR( int, ev_b, MAX_EVENTS );    // points / points / owner
    ARR( int, ev_c, MAX_EVENTS );    // chase: from cell
    ARR( int, ev_d, MAX_EVENTS );    // chase: to cell
};

game_t snap;   // start of turn, for restart_turn (JS ts.snapshot)

board_t* board_of( game_t* g, int p )
{
    if( g->shared ) return &g->boards[ 0 ];
    return &g->boards[ p ];
}

void add_event( game_t* g, int type, int a, int b, int c, int d )
{
    if( g->ev_count >= MAX_EVENTS ) return;
    int i = g->ev_count;
    g->ev_type[ i ] = type; g->ev_a[ i ] = a; g->ev_b[ i ] = b; g->ev_c[ i ] = c; g->ev_d[ i ] = d;
    g->ev_count = i + 1;
}

// =============================================================================
//   MARKET
// =============================================================================

int draw_token( game_t* g )
{
    if( g->token_bag_n == 0 ) return NONE;
    g->token_bag_n = g->token_bag_n - 1;
    return g->token_bag[ g->token_bag_n ];
}

void return_tokens( game_t* g, int* list, int n )
{
    for( int i = 0; i < n; i++ )
      if( list[ i ] != NONE ) { g->token_bag[ g->token_bag_n ] = list[ i ]; g->token_bag_n = g->token_bag_n + 1; }
    shuffle_ints( g->token_bag, g->token_bag_n, &g->rs );
}

// replace tokens at the given market slots; the old ones go back only after the new are drawn
void replace_tokens( game_t* g, int* idxs, int n )
{
    ARR( int, old, MARKET_SIZE );
    for( int i = 0; i < n; i++ ) old[ i ] = g->market_token[ idxs[ i ] ];
    for( int i = 0; i < n; i++ ) g->market_token[ idxs[ i ] ] = draw_token( g );
    return_tokens( g, old, n );
}

// the animal with exactly `count` tokens in the market, or NONE
int market_animal_with( game_t* g, int count )
{
    ARR( int, c, ANIMAL_COUNT );
    for( int a = 0; a < ANIMAL_COUNT; a++ ) c[ a ] = 0;
    for( int i = 0; i < MARKET_SIZE; i++ ) if( g->market_token[ i ] != NONE ) c[ g->market_token[ i ] ] += 1;
    for( int a = 0; a < ANIMAL_COUNT; a++ ) if( c[ a ] == count ) return a;
    return NONE;
}

// four matching tokens are replaced automatically, as often as needed
int resolve_auto_overpop( game_t* g )
{
    ARR( int, all, MARKET_SIZE ) = { 0, 1, 2, 3 };
    int guard = 0, happened = 0;
    while( guard < 30 )
    {
        guard++;
        if( market_animal_with( g, 4 ) == NONE ) break;
        replace_tokens( g, all, MARKET_SIZE );
        happened++;
    }
    return happened;
}

void start_turn( game_t* g );

// the animal with three matching tokens, while the free wipe is still available
int overpop_animal( game_t* g )
{
    if( g->phase != PHASE_CHOOSE || g->ts_overpop_used ) return NONE;
    return market_animal_with( g, 3 );
}

bool do_overpop_wipe( game_t* g )
{
    int a = overpop_animal( g );
    if( a == NONE ) return false;
    ARR( int, idxs, MARKET_SIZE );
    int n = 0;
    for( int i = 0; i < MARKET_SIZE; i++ ) if( g->market_token[ i ] == a ) { idxs[ n ] = i; n++; }
    replace_tokens( g, idxs, n );
    g->ts_overpop_used = true;
    resolve_auto_overpop( g );
    snap = *g;
    return true;
}

// Ranger badge: replace any market tokens
bool badge_cull( game_t* g, int* idxs, int n )
{
    int p = g->current;
    if( g->phase != PHASE_CHOOSE || g->badges[ p ] < 1 || n == 0 ) return false;
    g->badges[ p ] = g->badges[ p ] - 1;
    replace_tokens( g, idxs, n );
    resolve_auto_overpop( g );
    snap = *g;
    return true;
}

// =============================================================================
//   SPOTS
// =============================================================================

ARR( int, cell_mark, GRID_CELLS );
int cell_stamp;

// empty cells next to the board, in the order js/engine.js openSpots() lists them
int open_spots( board_t* b, int* out )
{
    cell_stamp++;
    int n = 0;
    for( int i = 0; i < b->count; i++ )
      for( int e = 0; e < 6; e++ )
      {
          int c = b->t[ i ].cell + dir_cell[ e ];
          if( b->at[ c ] == NONE && cell_mark[ c ] != cell_stamp ) { cell_mark[ c ] = cell_stamp; out[ n ] = c; n++; }
      }
    return n;
}

// tile indices of empty tiles that accept animal
int token_spots( board_t* b, int animal, int* out )
{
    if( animal == NONE ) return 0;
    int n = 0;
    for( int i = 0; i < b->count; i++ )
      if( b->t[ i ].token == NONE && ( b->t[ i ].amask & ( 1 << animal ) ) ) { out[ n ] = i; n++; }
    return n;
}

bool spots_contain( int* spots, int n, int x )
{
    for( int i = 0; i < n; i++ ) if( spots[ i ] == x ) return true;
    return false;
}

// =============================================================================
//   SETUP
// =============================================================================

void start_turn( game_t* g )
{
    g->phase = PHASE_CHOOSE;
    g->ts_overpop_used = false;
    g->ts_tile = NONE;
    g->ts_token = NONE;
    g->ts_tile_idx = NONE;
    g->ts_token_idx = NONE;
    g->ts_badge_pick = false;
    g->ts_placed = NONE;
    g->ts_settled = NONE;
    snap = *g;
}

// levels[ i ] per player; bots[ i ] = computer player; seed >= 0
void create_game( game_t* g, int n, bool shared, int* levels, bool* bots, int* cards, int seed, int turns )
{
    g->n = n;
    g->seed = seed;
    g->rs = seed;
    g->turns_per_player = turns;
    for( int a = 0; a < ANIMAL_COUNT; a++ ) g->cards[ a ] = cards[ a ];
    for( int i = 0; i < MAX_PLAYERS; i++ )
    {
        g->levels[ i ] = LEVEL_NORMAL;
        g->bots[ i ] = false;
        if( i < n ) { g->levels[ i ] = levels[ i ]; g->bots[ i ] = bots[ i ]; }
        g->badges[ i ] = 0;
        g->turns[ i ] = 0;
        for( int s = 0; s < SEASONS_PER_GAME; s++ ) g->season_pts[ i * SEASONS_PER_GAME + s ] = 0;
    }

    for( int i = 0; i < BOX_TILES; i++ ) g->tile_bag[ i ] = i;
    shuffle_ints( g->tile_bag, BOX_TILES, &g->rs );
    g->tile_bag_n = bv_min( BOX_TILES, n * turns + 3 );

    g->token_bag_n = 0;
    for( int a = 0; a < ANIMAL_COUNT; a++ )
      for( int i = 0; i < TOKENS_PER_ANIMAL; i++ ) { g->token_bag[ g->token_bag_n ] = a; g->token_bag_n = g->token_bag_n + 1; }
    shuffle_ints( g->token_bag, g->token_bag_n, &g->rs );

    ARR( int, habs, HAB_COUNT ) = { 0, 1, 2, 3, 4 };
    shuffle_ints( habs, HAB_COUNT, &g->rs );
    for( int i = 0; i < SEASONS_PER_GAME; i++ ) g->seasons[ i ] = habs[ i ];
    for( int i = 1; i < SEASONS_PER_GAME; i++ )   // calendar order
      for( int j = i; j > 0 && season_rank[ g->seasons[ j ] ] < season_rank[ g->seasons[ j - 1 ] ]; j-- )
      {
          int t = g->seasons[ j ]; g->seasons[ j ] = g->seasons[ j - 1 ]; g->seasons[ j - 1 ] = t;
      }

    ARR( int, non, 6 ) = { 0, 1, 2, 3, 4, 5 };
    ARR( int, cor, 5 ) = { 6, 7, 8, 9, 10 };
    shuffle_ints( non, 6, &g->rs );
    shuffle_ints( cor, 5, &g->rs );
    g->sightings[ 0 ] = non[ 0 ];
    g->sightings[ 1 ] = non[ 1 ];
    g->sightings[ 2 ] = cor[ 0 ];
    for( int s = 0; s < 3; s++ ) g->claim_n[ s ] = 0;

    ARR( int, clusters, 5 ) = { 0, 1, 2, 3, 4 };
    shuffle_ints( clusters, 5, &g->rs );
    g->shared = shared && n > 1;

    if( g->shared )
    {
        board_t* b = &g->boards[ 0 ];
        board_clear( b );
        int count = 1;
        if( n > 2 ) count = 2;
        for( int ci = 0; ci < count; ci++ )
          for( int j = 0; j < 3; j++ )
          {
              tile_t* st = &start_tiles[ clusters[ ci ] * 3 + j ];
              board_add( b, st, CELL( start_q[ j ] + 2 * ci, start_r[ j ] - ci ), st->rot, NONE );
          }
    }
    else
    {
        for( int p = 0; p < n; p++ )
        {
            board_t* b = &g->boards[ p ];
            board_clear( b );
            for( int j = 0; j < 3; j++ )
            {
                tile_t* st = &start_tiles[ clusters[ p ] * 3 + j ];
                board_add( b, st, CELL( start_q[ j ], start_r[ j ] ), st->rot, NONE );
            }
        }
    }

    for( int i = 0; i < MARKET_SIZE; i++ )
    {
        g->tile_bag_n = g->tile_bag_n - 1;
        g->market_tile[ i ] = g->tile_bag[ g->tile_bag_n ];
        g->market_token[ i ] = draw_token( g );
    }

    g->current = 0;
    g->finished = false;
    g->ev_count = 0;
    resolve_auto_overpop( g );
    start_turn( g );
}

// back to the start of this turn (or the last random reveal)
void restart_turn( game_t* g )
{
    bool used = g->ts_overpop_used;
    *g = snap;
    start_turn( g );
    g->ts_overpop_used = used;
}

// =============================================================================
//   TURN FLOW
// =============================================================================

int sighting_value( game_t* g, int s, int p )
{
    if( g->shared )
    {
        if( g->claim_n[ s ] > 0 ) return 0;
        return SHARED_SIGHT;
    }
    if( g->n == 1 )
    {
        if( g->turns[ p ] + 1 <= 14 ) return 6;
        return 3;
    }
    if( g->claim_n[ s ] == 0 || g->claim_round[ s * MAX_PLAYERS ] == g->turns[ p ] + 1 ) return 6;
    return 3;
}

bool has_claimed( game_t* g, int s, int p )
{
    for( int j = 0; j < g->claim_n[ s ]; j++ ) if( g->claim_p[ s * MAX_PLAYERS + j ] == p ) return true;
    return false;
}

bool choose( game_t* g, int tile_idx, int token_idx )
{
    if( g->phase != PHASE_CHOOSE ) return false;
    int p = g->current;
    if( token_idx == NONE ) token_idx = tile_idx;
    if( tile_idx < 0 || tile_idx >= MARKET_SIZE || token_idx < 0 || token_idx >= MARKET_SIZE ) return false;
    if( g->market_tile[ tile_idx ] == NONE ) return false;
    bool badge_pick = tile_idx != token_idx;
    if( badge_pick && g->badges[ p ] < 1 ) return false;
    if( badge_pick ) g->badges[ p ] = g->badges[ p ] - 1;
    g->ts_tile = g->market_tile[ tile_idx ];
    g->ts_token = g->market_token[ token_idx ];
    g->ts_tile_idx = tile_idx;
    g->ts_token_idx = token_idx;
    g->ts_badge_pick = badge_pick;
    g->market_tile[ tile_idx ] = NONE;
    g->market_token[ token_idx ] = NONE;
    g->phase = PHASE_TILE;
    return true;
}

bool can_place_tile( board_t* b, int cell )
{
    if( b->at[ cell ] != NONE ) return false;
    for( int e = 0; e < 6; e++ ) if( b->at[ cell + dir_cell[ e ] ] != NONE ) return true;
    return false;
}

bool place_tile( game_t* g, int cell, int rot )
{
    if( g->phase != PHASE_TILE ) return false;
    board_t* b = board_of( g, g->current );
    if( !can_place_tile( b, cell ) ) return false;
    tile_t* t = &box[ g->ts_tile ];
    int r = ( ( rot % 6 ) + 6 ) % 6;
    if( is_reserve( t ) ) r = 0;
    board_add( b, t, cell, r, g->current );
    g->ts_placed = cell;
    g->phase = PHASE_TOKEN;
    return true;
}

void finish_turn( game_t* g, bool chased, int animal, int owner, int from, int to )
{
    int p = g->current;
    board_t* b = board_of( g, p );
    g->ev_count = 0;
    if( chased ) add_event( g, EVENT_CHASE, animal, owner, from, to );

    ARR( int, pre, 3 );
    for( int s = 0; s < 3; s++ ) pre[ s ] = sighting_value( g, s, p );
    g->turns[ p ] = g->turns[ p ] + 1;

    if( g->turns[ p ] % SEASON_LEN == 0 )
    {
        int si = g->turns[ p ] / SEASON_LEN - 1;
        if( si < SEASONS_PER_GAME )
        {
            int owner_filter = NONE;
            if( g->shared ) owner_filter = p;
            int v = season_value( b, g->seasons[ si ], owner_filter );
            g->season_pts[ p * SEASONS_PER_GAME + si ] = v;
            add_event( g, EVENT_SEASON, si, v, 0, 0 );
        }
    }

    for( int s = 0; s < 3; s++ )
    {
        if( g->shared ) { if( g->claim_n[ s ] > 0 ) continue; }
        else if( has_claimed( g, s, p ) ) continue;

        if( sight_check( b, g->sightings[ s ] ) )
        {
            int j = s * MAX_PLAYERS + g->claim_n[ s ];
            g->claim_p[ j ] = p;
            g->claim_turn[ j ] = g->turns[ p ];
            g->claim_round[ j ] = g->turns[ p ];
            g->claim_n[ s ] = g->claim_n[ s ] + 1;
            add_event( g, EVENT_SIGHTING, g->sightings[ s ], pre[ s ], 0, 0 );
        }
    }

    for( int i = 0; i < MARKET_SIZE; i++ )
    {
        if( g->market_tile[ i ] == NONE && g->tile_bag_n > 0 )
        {
            g->tile_bag_n = g->tile_bag_n - 1;
            g->market_tile[ i ] = g->tile_bag[ g->tile_bag_n ];
        }
        if( g->market_token[ i ] == NONE ) g->market_token[ i ] = draw_token( g );
    }
    resolve_auto_overpop( g );

    bool all_done = true;
    for( int i = 0; i < g->n; i++ ) if( g->turns[ i ] < g->turns_per_player ) all_done = false;
    if( all_done )
    {
        g->finished = true;
        g->phase = PHASE_OVER;
        return;
    }

    g->current = ( g->current + 1 ) % g->n;
    start_turn( g );
}

// ---- Predator's Chase (shared reserve): a settled lion or leopard may chase a rival's
// prey animal next to it to another empty tile within 2 spaces that accepts it
bool is_predator( int animal ) { return animal == ANIMAL_LION || animal == ANIMAL_LEOPARD; }

ARR( int, chase_from, 6 );                 // tile index of each chaseable animal
ARR( int, chase_tos, 6 * MAX_TILES );      // [ option * MAX_TILES + j ] tile indices
ARR( int, chase_ntos, 6 );
int chase_n;
ARR( int, spot_buf, MAX_TILES );

int chase_options( game_t* g )
{
    chase_n = 0;
    if( !g->shared || g->ts_settled == NONE ) return 0;
    board_t* b = &g->boards[ 0 ];
    int k = b->at[ g->ts_settled ];
    if( k == NONE || !is_predator( b->t[ k ].token ) ) return 0;

    for( int e = 0; e < 6; e++ )
    {
        int n = nb_of( b, k, e );
        if( n == NONE ) continue;
        tile_t* t = &b->t[ n ];
        if( t->token == NONE || is_predator( t->token ) || t->tb < 0 || t->tb == g->current ) continue;
        int ns = token_spots( b, t->token, spot_buf );
        int m = 0;
        for( int j = 0; j < ns; j++ )
          if( hex_distance( b->t[ spot_buf[ j ] ].cell, t->cell ) <= 2 ) { chase_tos[ chase_n * MAX_TILES + m ] = spot_buf[ j ]; m++; }
        if( m > 0 ) { chase_from[ chase_n ] = n; chase_ntos[ chase_n ] = m; chase_n++; }
    }
    return chase_n;
}

int place_token( game_t* g, int cell )   // 0 = refused, 1 = done, 2 = done and a chase is possible
{
    if( g->phase != PHASE_TOKEN ) return 0;
    int p = g->current;
    board_t* b = board_of( g, p );
    int i = b->at[ cell ];
    if( i == NONE ) return 0;
    tile_t* t = &b->t[ i ];
    if( t->token != NONE || g->ts_token == NONE || !( t->amask & ( 1 << g->ts_token ) ) ) return 0;
    t->token = g->ts_token;
    t->tb = p;
    if( is_reserve( t ) ) g->badges[ p ] = g->badges[ p ] + 1;
    g->ts_settled = cell;
    if( chase_options( g ) > 0 ) { g->phase = PHASE_CHASE; return 2; }
    finish_turn( g, false, 0, 0, 0, 0 );
    return 1;
}

bool do_chase( game_t* g, int from_cell, int to_cell )
{
    if( g->phase != PHASE_CHASE ) return false;
    board_t* b = &g->boards[ 0 ];
    int from = b->at[ from_cell ], to = b->at[ to_cell ];
    chase_options( g );
    int opt = NONE;
    for( int o = 0; o < chase_n; o++ ) if( chase_from[ o ] == from ) opt = o;
    if( opt == NONE || !spots_contain( &chase_tos[ opt * MAX_TILES ], chase_ntos[ opt ], to ) ) return false;
    int owner = b->t[ from ].tb, animal = b->t[ from ].token;
    b->t[ to ].token = animal;
    b->t[ to ].tb = owner;
    b->t[ from ].token = NONE;
    b->t[ from ].tb = NONE;
    finish_turn( g, true, animal, owner, from_cell, to_cell );
    return true;
}

bool skip_chase( game_t* g )
{
    if( g->phase != PHASE_CHASE ) return false;
    finish_turn( g, false, 0, 0, 0, 0 );
    return true;
}

bool discard_token( game_t* g )
{
    if( g->phase != PHASE_TOKEN ) return false;
    ARR( int, list, 1 );
    list[ 0 ] = g->ts_token;
    return_tokens( g, list, 1 );
    finish_turn( g, false, 0, 0, 0, 0 );
    return true;
}

// Ranger badge: move one of your animals to another empty tile that accepts it
bool relocate( game_t* g, int from_cell, int to_cell )
{
    int p = g->current;
    if( g->phase != PHASE_CHOOSE || g->badges[ p ] < 1 ) return false;
    board_t* b = board_of( g, p );
    int from = b->at[ from_cell ], to = b->at[ to_cell ];
    if( from == NONE || to == NONE || b->t[ from ].token == NONE ) return false;
    int ns = token_spots( b, b->t[ from ].token, spot_buf );
    if( !spots_contain( spot_buf, ns, to ) ) return false;
    g->badges[ p ] = g->badges[ p ] - 1;
    b->t[ to ].token = b->t[ from ].token;
    b->t[ to ].tb = b->t[ from ].tb;
    b->t[ from ].token = NONE;
    b->t[ from ].tb = NONE;
    return true;
}

// =============================================================================
//   FINAL SCORES
// =============================================================================

ARR( int, fs_animal, MAX_PLAYERS * ANIMAL_COUNT );
ARR( int, fs_hab, MAX_PLAYERS * HAB_COUNT );
ARR( int, fs_bonus, MAX_PLAYERS * HAB_COUNT );
ARR( int, fs_sight, MAX_PLAYERS * 3 );
ARR( int, fs_total, MAX_PLAYERS );           // animals + corridors
ARR( int, fs_bonus_total, MAX_PLAYERS );
ARR( int, fs_sight_total, MAX_PLAYERS );
ARR( int, fs_season_total, MAX_PLAYERS );
ARR( int, fs_grand, MAX_PLAYERS );

int sighting_points( game_t* g, int s, int p )
{
    int idx = NONE;
    for( int j = g->claim_n[ s ] - 1; j >= 0; j-- ) if( g->claim_p[ s * MAX_PLAYERS + j ] == p ) idx = j;
    if( idx == NONE ) return 0;
    if( g->shared ) { if( idx == 0 ) return SHARED_SIGHT; return 0; }
    if( g->n == 1 ) { if( g->claim_turn[ s * MAX_PLAYERS + idx ] <= 14 ) return 6; return 3; }
    if( g->claim_round[ s * MAX_PLAYERS + idx ] == g->claim_round[ s * MAX_PLAYERS ] ) return 6;
    return 3;
}

void final_scores( game_t* g )
{
    int n = g->n;
    if( g->shared )
    {
        score_shared_all( &g->boards[ 0 ], g->cards, n );
        for( int i = 0; i < n * ANIMAL_COUNT; i++ ) fs_animal[ i ] = sh_animal[ i ];
        for( int i = 0; i < n * HAB_COUNT; i++ ) fs_hab[ i ] = sh_hab[ i ];
        for( int i = 0; i < n; i++ ) fs_total[ i ] = sh_total[ i ];
    }
    else
    {
        for( int p = 0; p < n; p++ )
        {
            score_board( &g->boards[ p ], g->cards );
            for( int a = 0; a < ANIMAL_COUNT; a++ ) fs_animal[ p * ANIMAL_COUNT + a ] = sc_animal[ a ];
            for( int h = 0; h < HAB_COUNT; h++ ) fs_hab[ p * HAB_COUNT + h ] = sc_hab[ h ];
            fs_total[ p ] = sc_total;
        }
    }

    corridor_bonuses( fs_hab, n, fs_bonus );
    for( int p = 0; p < n; p++ )
    {
        fs_bonus_total[ p ] = 0;
        for( int h = 0; h < HAB_COUNT; h++ ) fs_bonus_total[ p ] += fs_bonus[ p * HAB_COUNT + h ];
        fs_sight_total[ p ] = 0;
        for( int s = 0; s < 3; s++ ) { fs_sight[ p * 3 + s ] = sighting_points( g, s, p ); fs_sight_total[ p ] += fs_sight[ p * 3 + s ]; }
        fs_season_total[ p ] = 0;
        for( int s = 0; s < SEASONS_PER_GAME; s++ ) fs_season_total[ p ] += g->season_pts[ p * SEASONS_PER_GAME + s ];
        fs_grand[ p ] = fs_total[ p ] + fs_bonus_total[ p ] + g->badges[ p ] + fs_sight_total[ p ] + fs_season_total[ p ];
    }
}

// =============================================================================
//   BOTS
// =============================================================================

#define MILLI 1000

// bot evaluation of board b for player p (milli-points)
int eval_for( game_t* g, board_t* b, int p )
{
    if( !g->shared )
    {
        score_board( b, g->cards );
        return sc_total * MILLI;
    }
    score_shared_all( b, g->cards, g->n );
    int rival = 0;
    for( int j = 0; j < g->n; j++ ) if( j != p && sh_total[ j ] > rival ) rival = sh_total[ j ];
    return sh_total[ p ] * MILLI - 450 * rival;
}

// ranked placements for one market tile (rankPlacements)
#define MAX_PLACE 8
ARR( int, pl_cell, MARKET_SIZE * MAX_PLACE );
ARR( int, pl_rot, MARKET_SIZE * MAX_PLACE );
ARR( int, pl_v, MARKET_SIZE * MAX_PLACE );
ARR( int, pl_n, MARKET_SIZE );
ARR( int, open_buf, GRID_CELLS );

void rank_placements( board_t* b, tile_t* tile, int limit, int slot )
{
    int base = slot * MAX_PLACE;
    pl_n[ slot ] = 0;

    // only the new tile's habitats can change a corridor
    int other = 0;
    for( int h = 0; h < HAB_COUNT; h++ ) if( !has_hab( tile, h ) ) other += corridor( b, h, false );

    int nopen = open_spots( b, open_buf );
    int nrots = 6;
    if( is_reserve( tile ) ) nrots = 1;

    for( int o = 0; o < nopen; o++ )
    {
        int cell = open_buf[ o ];
        for( int rot = 0; rot < nrots; rot++ )
        {
            int i = board_add( b, tile, cell, rot, NONE );
            int hs = other;
            for( int h = 0; h < HAB_COUNT; h++ ) if( has_hab( tile, h ) ) hs += corridor( b, h, false );
            int m = 0, n = 0;
            for( int e = 0; e < 6; e++ )
            {
                int nb = nb_of( b, i, e );
                if( nb == NONE ) continue;
                n++;
                if( edge_hab( &b->t[ i ], e ) == edge_hab( &b->t[ nb ], ( e + 3 ) % 6 ) ) m++;
            }
            board_pop( b );
            int v = hs * MILLI + 350 * m - 150 * ( n - m ) + 50 * n;

            // stable top-`limit` insertion (same order as a stable sort, then slice)
            int count = pl_n[ slot ];
            int pos = count;
            while( pos > 0 && pl_v[ base + pos - 1 ] < v ) pos--;
            if( pos >= limit ) continue;
            if( count < limit ) count++;
            for( int j = count - 1; j > pos; j-- )
            {
                pl_cell[ base + j ] = pl_cell[ base + j - 1 ];
                pl_rot[ base + j ] = pl_rot[ base + j - 1 ];
                pl_v[ base + j ] = pl_v[ base + j - 1 ];
            }
            pl_cell[ base + pos ] = cell;
            pl_rot[ base + pos ] = rot;
            pl_v[ base + pos ] = v;
            pl_n[ slot ] = count;
        }
    }
}

// milli-points; always a multiple of 60
int open_slot_value( board_t* b )
{
    int v = 0;
    for( int i = 0; i < b->count; i++ )
      if( b->t[ i ].token == NONE )
      {
          v += 120 * b->t[ i ].nanimals;
          if( is_reserve( &b->t[ i ] ) ) v += 300;
      }
    return v;
}

ARR( int, pot_spots, MAX_TILES );

// how much the next animal of each kind could add (look-ahead), milli-points
int potential( game_t* g, board_t* b, int base, int owner, int cap )
{
    int total = 0;
    for( int a = 0; a < ANIMAL_COUNT; a++ )
    {
        int best = 0;
        int ns = token_spots( b, a, pot_spots );
        int step = 1;
        if( cap > 0 && ns > cap ) step = ( ns + cap - 1 ) / cap;
        for( int j = 0; j < ns; j += step )
        {
            tile_t* t = &b->t[ pot_spots[ j ] ];
            int old_tb = t->tb;
            t->token = a;
            t->tb = owner;
            int gain = eval_for( g, b, owner ) - base;
            t->token = NONE;
            t->tb = old_tb;
            if( gain > best ) best = gain;
        }
        total += best;
    }
    return total * 2 / 5;
}

struct plan_t
{
    int v;
    int s;
    int tile_idx;
    int token_idx;
    int cell;
    int rot;
    int token_cell;   // NONE = discard the token
    int chase_from;   // cells, NONE = no chase
    int chase_to;
    int chase_gain;
};

#define MAX_CANDS 16
ARR( plan_t, cands, MAX_CANDS );
int cand_n;
int cand_limit;
ARR( int, choice_buf, MAX_TILES );
ARR( int, chase_buf, MAX_TILES );

void cand_insert( plan_t* c )
{
    int pos = cand_n;
    while( pos > 0 && cands[ pos - 1 ].v < c->v ) pos--;
    if( pos >= cand_limit ) return;
    if( cand_n < cand_limit ) cand_n++;
    for( int j = cand_n - 1; j > pos; j-- ) cands[ j ] = cands[ j - 1 ];
    cands[ pos ] = *c;
}

// stable sort of the first n candidates by v, highest first
void cand_sort( int n )
{
    for( int i = 1; i < n; i++ )
    {
        plan_t c = cands[ i ];
        int j = i;
        while( j > 0 && cands[ j - 1 ].v < c.v ) { cands[ j ] = cands[ j - 1 ]; j--; }
        cands[ j ] = c;
    }
}

// puts the candidate's tile and token on board b (undo with cand_unapply)
int cand_old_tb;
void cand_apply( game_t* g, board_t* b, plan_t* c, int me )
{
    board_add( b, &box[ g->market_tile[ c->tile_idx ] ], c->cell, c->rot, me );
    if( c->token_cell != NONE )
    {
        tile_t* t = &b->t[ b->at[ c->token_cell ] ];
        cand_old_tb = t->tb;
        t->token = g->market_token[ c->token_idx ];
        t->tb = me;
    }
}

void cand_unapply( board_t* b, plan_t* c )
{
    if( c->token_cell != NONE )
    {
        tile_t* t = &b->t[ b->at[ c->token_cell ] ];
        t->token = NONE;
        t->tb = cand_old_tb;
    }
    board_pop( b );
}

// best Predator's Chase after the candidate (bestChase), with the candidate applied to b
void best_chase( game_t* g, board_t* b, plan_t* c, int me )
{
    c->chase_from = NONE;
    c->chase_to = NONE;
    c->chase_gain = 0;
    if( c->token_cell == NONE ) return;
    int k = b->at[ c->token_cell ];
    if( !is_predator( b->t[ k ].token ) ) return;
    bool found = false;

    for( int e = 0; e < 6; e++ )
    {
        int n = nb_of( b, k, e );
        if( n == NONE ) continue;
        tile_t* t = &b->t[ n ];
        if( t->token == NONE || is_predator( t->token ) || t->tb < 0 || t->tb == me ) continue;
        int ns = token_spots( b, t->token, chase_buf );

        for( int j = 0; j < ns; j++ )
        {
            tile_t* to = &b->t[ chase_buf[ j ] ];
            if( hex_distance( to->cell, t->cell ) > 2 ) continue;
            int animal = t->token, owner = t->tb, old_tb = to->tb;
            to->token = animal; to->tb = owner;
            t->token = NONE; t->tb = NONE;
            int gain = eval_for( g, b, me ) - c->s;
            t->token = animal; t->tb = owner;
            to->token = NONE; to->tb = old_tb;
            if( gain > 400 && ( !found || gain > c->chase_gain ) )
            {
                found = true;
                c->chase_from = t->cell;
                c->chase_to = to->cell;
                c->chase_gain = gain;
            }
        }
    }
}

plan_t bot_plan;

// plans the current player's whole turn into bot_plan (planBotTurn); phase must be choose
void plan_bot_turn( game_t* g )
{
    int me = g->current;
    int lvl = g->levels[ me ];
    bool sh = g->shared;
    board_t* b = board_of( g, me );
    int turns_left = g->turns_per_player - g->turns[ me ];

    // options: [ tile slot, token slot, badge cost ]
    ARR( int, opt_t, 16 );
    ARR( int, opt_k, 16 );
    ARR( int, opt_c, 16 );
    int nopt = 0;
    for( int i = 0; i < MARKET_SIZE; i++ )
      if( g->market_tile[ i ] != NONE ) { opt_t[ nopt ] = i; opt_k[ nopt ] = i; opt_c[ nopt ] = 0; nopt++; }
    if( lvl == LEVEL_HARD && g->badges[ me ] > 0 )
      for( int i = 0; i < MARKET_SIZE; i++ )
        for( int j = 0; j < MARKET_SIZE; j++ )
          if( i != j && g->market_tile[ i ] != NONE && g->market_token[ j ] != NONE ) { opt_t[ nopt ] = i; opt_k[ nopt ] = j; opt_c[ nopt ] = 1; nopt++; }

    int K = 5;
    if( lvl == LEVEL_EASY ) K = 3;
    if( lvl == LEVEL_HARD ) K = 8;
    int future = 0;
    if( lvl != LEVEL_EASY && turns_left > 2 ) future = 1;
    int season_idx = bv_min( 3, g->turns[ me ] / SEASON_LEN );
    int season_w = 250 + 150 * ( ( g->turns[ me ] % SEASON_LEN ) + 1 );
    if( lvl == LEVEL_EASY ) season_w = 300;
    int season_owner = NONE;
    if( sh ) season_owner = me;

    ARR( bool, open, 3 );
    for( int s = 0; s < 3; s++ )
    {
        if( sh ) open[ s ] = g->claim_n[ s ] == 0;
        else open[ s ] = !has_claimed( g, s, me );
    }

    // keep only as many ranked candidates as the later steps look at
    cand_n = 0;
    cand_limit = 1;
    if( sh && lvl != LEVEL_EASY ) cand_limit = 6;
    if( future ) { cand_limit = 8; if( lvl == LEVEL_HARD ) cand_limit = 14; }

    ARR( bool, ranked, MARKET_SIZE ) = { false, false, false, false };
    plan_t c;

    for( int o = 0; o < nopt; o++ )
    {
        int ti = opt_t[ o ], ki = opt_k[ o ];
        tile_t* tile = &box[ g->market_tile[ ti ] ];
        int animal = g->market_token[ ki ];
        if( !ranked[ ti ] ) { rank_placements( b, tile, K, ti ); ranked[ ti ] = true; }

        for( int pl = 0; pl < pl_n[ ti ]; pl++ )
        {
            int cell = pl_cell[ ti * MAX_PLACE + pl ];
            board_add( b, tile, cell, pl_rot[ ti * MAX_PLACE + pl ], me );
            int nchoice = token_spots( b, animal, choice_buf );

            for( int ch = -1; ch < nchoice; ch++ )
            {
                int spot = NONE, old_tb = NONE, badge = 0;
                if( ch >= 0 )
                {
                    spot = choice_buf[ ch ];
                    old_tb = b->t[ spot ].tb;
                    b->t[ spot ].token = animal;
                    b->t[ spot ].tb = me;
                    if( is_reserve( &b->t[ spot ] ) ) badge = 1;
                }

                int s = eval_for( g, b, me );
                int sv = 0;
                for( int k = 0; k < 3; k++ )
                  if( open[ k ] && sight_check( b, g->sightings[ k ] ) )
                  {
                      if( sh ) sv += SHARED_SIGHT;
                      else if( g->claim_n[ k ] > 0 ) sv += 3;
                      else sv += 6;
                  }
                int slots = 0;
                if( future ) slots = open_slot_value( b );
                if( spot == NONE ) slots = slots * 3 / 5;

                c.v = s + sv * MILLI + season_w * season_value( b, g->seasons[ season_idx ], season_owner )
                    + badge * 1400 - opt_c[ o ] * 1600 + pl_v[ ti * MAX_PLACE + pl ] / 50 + slots;
                if( lvl == LEVEL_EASY ) c.v += rng_below( &g->rs, 6000 );
                c.s = s;
                c.tile_idx = ti;
                c.token_idx = ki;
                c.cell = cell;
                c.rot = pl_rot[ ti * MAX_PLACE + pl ];
                c.token_cell = NONE;
                if( spot != NONE ) c.token_cell = b->t[ spot ].cell;
                c.chase_from = NONE;
                c.chase_to = NONE;
                c.chase_gain = 0;
                cand_insert( &c );

                if( spot != NONE ) { b->t[ spot ].token = NONE; b->t[ spot ].tb = old_tb; }
            }

            board_pop( b );
        }
    }

    if( future )
    {
        int cap = 0;
        if( sh ) cap = 10;
        for( int i = 0; i < cand_n; i++ )
        {
            cand_apply( g, b, &cands[ i ], me );
            int pot = potential( g, b, cands[ i ].s, me, cap );
            cand_unapply( b, &cands[ i ] );
            if( lvl == LEVEL_HARD ) cands[ i ].v += pot * 9 / 20;
            else cands[ i ].v += pot * 3 / 10;
        }
        cand_sort( cand_n );
    }

    if( sh && lvl != LEVEL_EASY )
    {
        int top = bv_min( 6, cand_n );
        for( int i = 0; i < top; i++ )
        {
            cand_apply( g, b, &cands[ i ], me );
            best_chase( g, b, &cands[ i ], me );
            cand_unapply( b, &cands[ i ] );
            if( cands[ i ].chase_from != NONE ) cands[ i ].v += cands[ i ].chase_gain;
        }
        cand_sort( top );
    }

    bot_plan = cands[ 0 ];
}

// should the bot take the free three-of-a-kind wipe?
bool bot_wants_overpop( game_t* g )
{
    int a = overpop_animal( g );
    if( a == NONE ) return false;
    return token_spots( board_of( g, g->current ), a, spot_buf ) < 2 || g->levels[ g->current ] == LEVEL_HARD;
}

// plays a complete bot turn (playBotTurn); returns whether it took the wipe
bool play_bot_turn( game_t* g )
{
    bool wipe = bot_wants_overpop( g );
    if( wipe ) do_overpop_wipe( g );
    plan_bot_turn( g );
    plan_t* p = &bot_plan;
    choose( g, p->tile_idx, p->token_idx );
    place_tile( g, p->cell, p->rot );
    board_t* b = board_of( g, g->current );
    int ns = token_spots( b, g->ts_token, spot_buf );
    if( p->token_cell != NONE && spots_contain( spot_buf, ns, b->at[ p->token_cell ] ) )
    {
        int r = place_token( g, p->token_cell );
        if( r == 2 )
        {
            if( !( p->chase_from != NONE && do_chase( g, p->chase_from, p->chase_to ) ) ) skip_chase( g );
        }
    }
    else discard_token( g );
    return wipe;
}

#endif

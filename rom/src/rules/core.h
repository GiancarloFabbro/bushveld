// Bushveld rules — port of js/core.js: RNG, hex maths, the box of tiles, scoring,
// Sightings, Seasons, corridors and the shared-reserve split. Results must match the
// JavaScript exactly; rom/tests/run-rules-test.ps1 checks that game by game.
//
// Boards keep tiles in insertion order (like JS object keys), because several rules
// depend on that order (e.g. which of two equal corridors counts for a Season).
#ifndef BV_CORE_H
#define BV_CORE_H

#include "defs.h"

int bv_min( int a, int b ) { if( a < b ) return a; return b; }
int bv_max( int a, int b ) { if( a > b ) return a; return b; }
int bv_abs( int a ) { if( a < 0 ) return -a; return a; }

int popcount5( int mask )
{
    int n = 0;
    for( int i = 0; i < 5; i++ ) if( mask & ( 1 << i ) ) n++;
    return n;
}

// =============================================================================
//   RNG: mulberry32, bit-exact with nextRand() in js/core.js
// =============================================================================

// advances the state and returns the 32 random bits (JS returns them / 2^32)
int rng_next( int* rs )
{
    int a = *rs + 0x6D2B79F5;
    *rs = a;
    int t = ( a ^ ( ( a >> 15 ) & 0x1FFFF ) ) * ( 1 | a );           // >>> emulated by masking
    t = ( t + ( t ^ ( ( t >> 7 ) & 0x1FFFFFF ) ) * ( 61 | t ) ) ^ t;
    return t ^ ( ( t >> 14 ) & 0x3FFFF );
}

// Math.floor(nextRand(state) * n) for 0 < n < 32768, using only 32-bit integers
int rng_below( int* rs, int n )
{
    int u = rng_next( rs );
    int hi = ( u >> 16 ) & 0xFFFF;
    int lo = u & 0xFFFF;
    return ( hi * n + ( ( lo * n ) >> 16 ) ) >> 16;
}

void shuffle_ints( int* arr, int len, int* rs )
{
    for( int i = len - 1; i > 0; i-- )
    {
        int j = rng_below( rs, i + 1 );
        int t = arr[ i ];
        arr[ i ] = arr[ j ];
        arr[ j ] = t;
    }
}

// =============================================================================
//   TILES AND BOARDS
// =============================================================================

struct tile_t
{
    int id;            // box tiles 0..84 (JS "t0".."t84"); start tiles 100 + 3*cluster + 0..2
    int nhab;          // 1 = single-habitat Reserve tile, 2 = dual
    ARR( int, hab, 2 );
    int nanimals;
    ARR( int, animals, 3 );
    int amask;         // bit per animal accepted
    int rot;
    int token;         // settled animal or NONE
    int by;            // player who laid it (NONE for start tiles)
    int tb;            // player who settled its animal (NONE when empty)
    int cell;
};

struct board_t
{
    int count;
    ARR( tile_t, t, MAX_TILES );
    ARR( int, at, GRID_CELLS );   // cell -> tile index or NONE
};

// neighbour directions (DIRS in js/core.js) and the matching cell offsets
ARR( int, dir_q, 6 ) = { 1, 1, 0, -1, -1, 0 };
ARR( int, dir_r, 6 ) = { -1, 0, 1, 1, 0, -1 };
ARR( int, dir_cell, 6 ) = { -63, 1, 64, 63, -1, -64 };

void board_clear( board_t* b )
{
    b->count = 0;
    for( int i = 0; i < GRID_CELLS; i++ ) b->at[ i ] = NONE;
}

// appends a copy of tile at cell with its token cleared; returns the new index
int board_add( board_t* b, tile_t* tile, int cell, int rot, int by )
{
    int i = b->count;
    b->count = i + 1;
    tile_t* t = &b->t[ i ];
    *t = *tile;
    t->rot = rot;
    t->token = NONE;
    t->by = by;
    t->tb = NONE;
    t->cell = cell;
    b->at[ cell ] = i;
    return i;
}

// removes the most recently added tile (bots try placements and take them back)
void board_pop( board_t* b )
{
    b->count = b->count - 1;
    b->at[ b->t[ b->count ].cell ] = NONE;
}

// tile index of the neighbour of tile i across edge e, or NONE
int nb_of( board_t* b, int i, int e )
{
    return b->at[ b->t[ i ].cell + dir_cell[ e ] ];
}

bool has_hab( tile_t* t, int h )
{
    if( t->hab[ 0 ] == h ) return true;
    return t->nhab == 2 && t->hab[ 1 ] == h;
}

int hab_mask( tile_t* t )
{
    int m = 1 << t->hab[ 0 ];
    if( t->nhab == 2 ) m = m | ( 1 << t->hab[ 1 ] );
    return m;
}

bool is_reserve( tile_t* t ) { return t->nhab == 1; }

// habitat on edge e of a placed tile; dual tiles have hab[0] on edges rot..rot+2
int edge_hab( tile_t* t, int e )
{
    if( t->nhab == 1 ) return t->hab[ 0 ];
    int d = ( e - t->rot + 6 ) % 6;
    if( d < 3 ) return t->hab[ 0 ];
    return t->hab[ 1 ];
}

int hex_distance( int c1, int c2 )
{
    int dq = CELL_Q( c1 ) - CELL_Q( c2 );
    int dr = CELL_R( c1 ) - CELL_R( c2 );
    return ( bv_abs( dq ) + bv_abs( dr ) + bv_abs( dq + dr ) ) / 2;
}

bool has_neighbor_token( board_t* b, int i, int animal )
{
    for( int e = 0; e < 6; e++ )
    {
        int n = nb_of( b, i, e );
        if( n != NONE && b->t[ n ].token == animal ) return true;
    }
    return false;
}

int count_neighbor_token( board_t* b, int i, int animal )
{
    int c = 0;
    for( int e = 0; e < 6; e++ )
    {
        int n = nb_of( b, i, e );
        if( n != NONE && b->t[ n ].token == animal ) c++;
    }
    return c;
}

// =============================================================================
//   THE BOX: 25 Reserve tiles + 60 dual tiles, and the five starting landscapes
// =============================================================================

ARR( tile_t, box, BOX_TILES );
ARR( tile_t, start_tiles, START_TILES );   // cluster c = start_tiles[ 3c .. 3c+2 ]
ARR( int, start_q, 3 ) = { 0, -1, 0 };
ARR( int, start_r, 3 ) = { 0, 1, 1 };

void tile_set( tile_t* t, int id, int h0, int h1, int a0, int a1, int a2, int rot )
{
    t->id = id;
    t->hab[ 0 ] = h0;
    t->hab[ 1 ] = h1;
    t->nhab = 2;
    if( h1 == NONE ) t->nhab = 1;
    t->animals[ 0 ] = a0;
    t->animals[ 1 ] = a1;
    t->animals[ 2 ] = a2;
    t->nanimals = 1;
    if( a1 != NONE ) t->nanimals = 2;
    if( a2 != NONE ) t->nanimals = 3;
    t->amask = 0;
    for( int i = 0; i < t->nanimals; i++ ) t->amask = t->amask | ( 1 << t->animals[ i ] );
    t->rot = rot;
    t->token = NONE;
    t->by = NONE;
    t->tb = NONE;
    t->cell = NONE;
}

// combos(list of 5, 2) and combos(5, 3) in the same order as js/core.js
ARR( int, pair_a, 10 ) = { 0, 0, 0, 0, 1, 1, 1, 2, 2, 3 };
ARR( int, pair_b, 10 ) = { 1, 2, 3, 4, 2, 3, 4, 3, 4, 4 };
ARR( int, trio_a, 10 ) = { 0, 0, 0, 0, 0, 0, 1, 1, 1, 2 };
ARR( int, trio_b, 10 ) = { 1, 1, 1, 2, 2, 3, 2, 2, 3, 3 };
ARR( int, trio_c, 10 ) = { 2, 3, 4, 3, 4, 4, 3, 4, 4, 4 };

void build_box()
{
    int id = 0;
    for( int h = 0; h < HAB_COUNT; h++ )
      for( int a = 0; a < ANIMAL_COUNT; a++ )
      {
          tile_set( &box[ id ], id, h, NONE, a, NONE, NONE, 0 );
          id++;
      }

    // animal sets: each pair 4 times, each trio twice (set index < 10 = pair, >= 10 = trio)
    ARR( int, sets, 60 );
    int n = 0;
    for( int p = 0; p < 10; p++ ) for( int i = 0; i < 4; i++ ) { sets[ n ] = p; n++; }
    for( int t = 0; t < 10; t++ ) for( int i = 0; i < 2; i++ ) { sets[ n ] = 10 + t; n++; }
    int rs = 1994;
    shuffle_ints( sets, 60, &rs );

    int c = 0;
    for( int hp = 0; hp < 10; hp++ )
      for( int k = 0; k < 6; k++ )
      {
          int h0 = pair_a[ hp ], h1 = pair_b[ hp ];
          if( k % 2 ) { h0 = pair_b[ hp ]; h1 = pair_a[ hp ]; }
          int s = sets[ c ];
          c++;
          if( s < 10 ) tile_set( &box[ id ], id, h0, h1, pair_a[ s ], pair_b[ s ], NONE, 0 );
          else tile_set( &box[ id ], id, h0, h1, trio_a[ s - 10 ], trio_b[ s - 10 ], trio_c[ s - 10 ], 0 );
          id++;
      }

    for( int i = 0; i < 5; i++ )
    {
        tile_set( &start_tiles[ i * 3 ], 100 + i * 3, i, NONE, i, NONE, NONE, 0 );
        tile_set( &start_tiles[ i * 3 + 1 ], 101 + i * 3, ( i + 1 ) % 5, ( i + 2 ) % 5, ( i + 1 ) % 5, ( i + 3 ) % 5, NONE, 1 );
        tile_set( &start_tiles[ i * 3 + 2 ], 102 + i * 3, ( i + 3 ) % 5, ( i + 4 ) % 5, ( i + 2 ) % 5, ( i + 4 ) % 5, i, 4 );
    }
}

// =============================================================================
//   TOKENS AND GROUPS
// =============================================================================

ARR( int, tok_list, MAX_TILES );
int tok_n;

void tokens_of( board_t* b, int animal )
{
    tok_n = 0;
    for( int i = 0; i < b->count; i++ )
      if( b->t[ i ].token == animal ) { tok_list[ tok_n ] = i; tok_n++; }
}

// connected groups of one animal, in the order js/core.js groupsOf() finds them
ARR( int, grp_keys, MAX_TILES );
ARR( int, grp_first, MAX_TILES );
ARR( int, grp_len, MAX_TILES );
int grp_count;
ARR( int, grp_seen, MAX_TILES );
int grp_stamp;
ARR( int, grp_stack, MAX_TILES );

void groups_of( board_t* b, int animal )
{
    grp_stamp++;
    grp_count = 0;
    int used = 0;

    for( int i = 0; i < b->count; i++ )
    {
        if( b->t[ i ].token != animal || grp_seen[ i ] == grp_stamp ) continue;
        grp_first[ grp_count ] = used;
        int sp = 0;
        grp_stack[ sp ] = i; sp++;
        grp_seen[ i ] = grp_stamp;

        while( sp > 0 )
        {
            sp--;
            int c = grp_stack[ sp ];
            grp_keys[ used ] = c; used++;

            for( int e = 0; e < 6; e++ )
            {
                int n = nb_of( b, c, e );
                if( n != NONE && grp_seen[ n ] != grp_stamp && b->t[ n ].token == animal )
                {
                    grp_seen[ n ] = grp_stamp;
                    grp_stack[ sp ] = n; sp++;
                }
            }
        }

        grp_len[ grp_count ] = used - grp_first[ grp_count ];
        grp_count++;
    }
}

int largest_group( board_t* b, int animal )
{
    groups_of( b, animal );
    int best = 0;
    for( int g = 0; g < grp_count; g++ ) best = bv_max( best, grp_len[ g ] );
    return best;
}

// =============================================================================
//   SCORING NOTES (which tiles scored what) — only needed for the shared split
// =============================================================================

#define MAX_NOTES 256
bool notes_on;
ARR( int, note_keys, 512 );
ARR( int, note_first, MAX_NOTES );
ARR( int, note_len, MAX_NOTES );
ARR( int, note_pts, MAX_NOTES );
int note_count;
int note_used;

void note_reset() { note_count = 0; note_used = 0; }

void note_keys_add( int* keys, int n, int pts )
{
    if( !notes_on ) return;
    note_first[ note_count ] = note_used;
    note_len[ note_count ] = n;
    note_pts[ note_count ] = pts;
    for( int i = 0; i < n; i++ ) { note_keys[ note_used ] = keys[ i ]; note_used++; }
    note_count++;
}

void note_group( int g, int pts ) { note_keys_add( &grp_keys[ grp_first[ g ] ], grp_len[ g ], pts ); }

void note_one( int key, int pts )
{
    ARR( int, k, 1 );
    k[ 0 ] = key;
    note_keys_add( k, 1, pts );
}

// =============================================================================
//   WILDLIFE CARDS (CARDS in js/core.js)
// =============================================================================

ARR( int, T_LION_A, 6 )     = { 0, 2, 5, 8, 12, 16 };
ARR( int, T_ELEPHANT_A, 6 ) = { 0, 2, 5, 9, 14, 20 };
ARR( int, T_ELEPHANT_B, 7 ) = { 0, 2, 5, 9, 14, 19, 24 };
ARR( int, T_RHINO_A, 7 )    = { 0, 2, 4, 7, 10, 14, 18 };
ARR( int, T_LEOPARD, 5 )    = { 0, 1, 2, 4, 6 };
ARR( int, T_BUFFALO_A, 7 )  = { 0, 2, 3, 4, 5, 5, 5 };

int lookup( int* table, int len, int n, int step )
{
    if( n < len ) return table[ n ];
    return table[ len - 1 ] + ( n - len + 1 ) * step;
}

bool collinear( board_t* b, int g )
{
    int len = grp_len[ g ];
    if( len < 2 ) return true;
    int* keys = &grp_keys[ grp_first[ g ] ];
    int q0 = CELL_Q( b->t[ keys[ 0 ] ].cell ), r0 = CELL_R( b->t[ keys[ 0 ] ].cell );
    bool same_q = true, same_r = true, same_s = true;

    for( int i = 1; i < len; i++ )
    {
        int q = CELL_Q( b->t[ keys[ i ] ].cell ), r = CELL_R( b->t[ keys[ i ] ].cell );
        if( q != q0 ) same_q = false;
        if( r != r0 ) same_r = false;
        if( q + r != q0 + r0 ) same_s = false;
    }

    return same_q || same_r || same_s;
}

// species (bit per animal) on the neighbours of tile i, optionally excluding one animal
int neighbor_species( board_t* b, int i, int exclude )
{
    int m = 0;
    for( int e = 0; e < 6; e++ )
    {
        int n = nb_of( b, i, e );
        if( n != NONE && b->t[ n ].token != NONE && b->t[ n ].token != exclude ) m = m | ( 1 << b->t[ n ].token );
    }
    return m;
}

int score_lion( board_t* b, int v )
{
    int points = 0;
    groups_of( b, ANIMAL_LION );

    for( int g = 0; g < grp_count; g++ )
    {
        int len = grp_len[ g ], p = 0;

        if( v == CARD_A ) p = lookup( T_LION_A, 6, len, 4 );
        else if( v == CARD_B ) { if( len == 2 ) p = 6; else if( len == 3 ) p = 11; }
        else if( len >= 2 )
        {
            int m = 0;
            for( int j = 0; j < len; j++ ) m = m | neighbor_species( b, grp_keys[ grp_first[ g ] + j ], ANIMAL_LION );
            p = 3 * popcount5( m );
        }

        points += p;
        note_group( g, p );
    }

    return points;
}

int score_elephant( board_t* b, int v )
{
    int points = 0;

    if( v == CARD_A )
    {
        groups_of( b, ANIMAL_ELEPHANT );
        for( int g = 0; g < grp_count; g++ )
        {
            int p = 0;
            if( collinear( b, g ) ) p = lookup( T_ELEPHANT_A, 6, grp_len[ g ], 6 );
            points += p;
            note_group( g, p );
        }
    }

    else if( v == CARD_B )
    {
        groups_of( b, ANIMAL_ELEPHANT );
        if( grp_count == 0 ) return 0;
        int best = 0;
        for( int g = 1; g < grp_count; g++ ) if( grp_len[ g ] > grp_len[ best ] ) best = g;
        points = lookup( T_ELEPHANT_B, 7, grp_len[ best ], 0 );
        note_group( best, points );
        for( int g = 0; g < grp_count; g++ ) if( g != best ) note_group( g, 0 );
    }

    else
    {
        tokens_of( b, ANIMAL_ELEPHANT );
        for( int j = 0; j < tok_n; j++ )
        {
            int k = tok_list[ j ];
            bool near = has_hab( &b->t[ k ], HAB_WETLAND );
            for( int e = 0; e < 6 && !near; e++ )
            {
                int n = nb_of( b, k, e );
                if( n != NONE && has_hab( &b->t[ n ], HAB_WETLAND ) ) near = true;
            }
            int p = bv_min( 3, count_neighbor_token( b, k, ANIMAL_ELEPHANT ) );
            if( near ) p++;
            points += p;
            note_one( k, p );
        }
    }

    return points;
}

int score_rhino( board_t* b, int v )
{
    int points = 0;
    tokens_of( b, ANIMAL_RHINO );

    if( v == CARD_A )
    {
        ARR( int, solo, MAX_TILES );
        int solo_n = 0;
        for( int j = 0; j < tok_n; j++ )
          if( !has_neighbor_token( b, tok_list[ j ], ANIMAL_RHINO ) ) { solo[ solo_n ] = tok_list[ j ]; solo_n++; }
        points = lookup( T_RHINO_A, 7, solo_n, 4 );
        if( solo_n > 0 ) note_keys_add( solo, solo_n, points );
        for( int j = 0; j < tok_n; j++ )
          if( has_neighbor_token( b, tok_list[ j ], ANIMAL_RHINO ) ) note_one( tok_list[ j ], 0 );
        return points;
    }

    for( int j = 0; j < tok_n; j++ )
    {
        int k = tok_list[ j ], p = 0;

        if( !has_neighbor_token( b, k, ANIMAL_RHINO ) )
        {
            if( v == CARD_B )
            {
                int m = hab_mask( &b->t[ k ] );
                for( int e = 0; e < 6; e++ )
                {
                    int n = nb_of( b, k, e );
                    if( n != NONE ) m = m | hab_mask( &b->t[ n ] );
                }
                p = bv_min( 4, popcount5( m ) );
            }
            else p = 1 + 2 * bv_min( 2, count_neighbor_token( b, k, ANIMAL_BUFFALO ) );
        }

        points += p;
        note_one( k, p );
    }

    return points;
}

int score_leopard( board_t* b, int v )
{
    int points = 0;
    tokens_of( b, ANIMAL_LEOPARD );

    for( int j = 0; j < tok_n; j++ )
    {
        int k = tok_list[ j ], p = 0;

        if( v == CARD_B )
        {
            bool alone = true;
            for( int o = 0; o < tok_n; o++ )
              if( o != j && hex_distance( b->t[ k ].cell, b->t[ tok_list[ o ] ].cell ) <= 2 ) alone = false;

            if( alone )
            {
                int m = 0;
                for( int i = 0; i < b->count; i++ )
                {
                    int t = b->t[ i ].token;
                    if( t != NONE && t != ANIMAL_LEOPARD && hex_distance( b->t[ k ].cell, b->t[ i ].cell ) <= 2 ) m = m | ( 1 << t );
                }
                p = T_LEOPARD[ popcount5( m ) ];
            }
        }

        else if( !has_neighbor_token( b, k, ANIMAL_LEOPARD ) )
        {
            if( v == CARD_A ) p = T_LEOPARD[ popcount5( neighbor_species( b, k, ANIMAL_LEOPARD ) ) ];
            else
            {
                p = popcount5( neighbor_species( b, k, NONE ) );
                if( has_hab( &b->t[ k ], HAB_FOREST ) ) p += 2;
            }
        }

        points += p;
        note_one( k, p );
    }

    return points;
}

int score_buffalo( board_t* b, int v )
{
    int points = 0;

    if( v == CARD_A )
    {
        tokens_of( b, ANIMAL_BUFFALO );
        for( int j = 0; j < tok_n; j++ )
        {
            int p = T_BUFFALO_A[ count_neighbor_token( b, tok_list[ j ], ANIMAL_BUFFALO ) ];
            points += p;
            note_one( tok_list[ j ], p );
        }
        return points;
    }

    groups_of( b, ANIMAL_BUFFALO );
    for( int g = 0; g < grp_count; g++ )
    {
        int len = grp_len[ g ], p = 0;
        int* keys = &grp_keys[ grp_first[ g ] ];

        if( v == CARD_B )
        {
            if( len >= 2 )
            {
                int m = 0;
                for( int j = 0; j < len; j++ ) m = m | hab_mask( &b->t[ keys[ j ] ] );
                p = 3 * popcount5( m );
            }
        }
        else
        {
            bool wet = false;
            for( int j = 0; j < len; j++ ) if( has_hab( &b->t[ keys[ j ] ], HAB_WETLAND ) ) wet = true;
            p = len;
            if( wet ) p = len * 3;
        }

        points += p;
        note_group( g, p );
    }

    return points;
}

int score_card( board_t* b, int animal, int v )
{
    if( animal == ANIMAL_LION ) return score_lion( b, v );
    if( animal == ANIMAL_ELEPHANT ) return score_elephant( b, v );
    if( animal == ANIMAL_RHINO ) return score_rhino( b, v );
    if( animal == ANIMAL_LEOPARD ) return score_leopard( b, v );
    return score_buffalo( b, v );
}

// =============================================================================
//   HABITAT CORRIDORS (largestCorridor in js/core.js, same union-find and tie order)
// =============================================================================

ARR( int, cor_list, MAX_TILES );
ARR( int, cor_parent, MAX_TILES );
ARR( int, cor_mark, MAX_TILES );
ARR( int, cor_size, MAX_TILES );
ARR( int, cor_smark, MAX_TILES );
ARR( int, cor_roots, MAX_TILES );
int cor_stamp;
ARR( int, cor_keys, MAX_TILES );   // tiles of the largest corridor, when asked for
int cor_len;

int cor_find( int x )
{
    while( cor_parent[ x ] != x )
    {
        cor_parent[ x ] = cor_parent[ cor_parent[ x ] ];
        x = cor_parent[ x ];
    }
    return x;
}

int corridor( board_t* b, int hab, bool want_keys )
{
    cor_stamp++;
    int n = 0;

    for( int i = 0; i < b->count; i++ )
      if( has_hab( &b->t[ i ], hab ) )
      {
          cor_list[ n ] = i; n++;
          cor_parent[ i ] = i;
          cor_mark[ i ] = cor_stamp;
      }

    for( int j = 0; j < n; j++ )
    {
        int k = cor_list[ j ];
        for( int e = 0; e < 3; e++ )   // the other 3 edges are covered from the other side
        {
            int nk = nb_of( b, k, e );
            if( nk == NONE || cor_mark[ nk ] != cor_stamp ) continue;
            if( edge_hab( &b->t[ k ], e ) == hab && edge_hab( &b->t[ nk ], ( e + 3 ) % 6 ) == hab )
            {
                int ra = cor_find( k ), rb = cor_find( nk );
                if( ra != rb ) cor_parent[ ra ] = rb;
            }
        }
    }

    // group sizes, with roots in order of first appearance (JS object key order)
    int roots = 0;
    for( int j = 0; j < n; j++ )
    {
        int r = cor_find( cor_list[ j ] );
        if( cor_smark[ r ] != cor_stamp ) { cor_smark[ r ] = cor_stamp; cor_size[ r ] = 0; cor_roots[ roots ] = r; roots++; }
        cor_size[ r ] = cor_size[ r ] + 1;
    }

    int best = NONE, best_size = 0;
    for( int j = 0; j < roots; j++ )
      if( cor_size[ cor_roots[ j ] ] > best_size ) { best = cor_roots[ j ]; best_size = cor_size[ best ]; }

    if( want_keys )
    {
        cor_len = 0;
        for( int j = 0; j < n; j++ )
          if( best != NONE && cor_find( cor_list[ j ] ) == best ) { cor_keys[ cor_len ] = cor_list[ j ]; cor_len++; }
    }

    return best_size;
}

// =============================================================================
//   SIGHTINGS AND SEASONS
// =============================================================================

ARR( int, sight_need, SIGHT_COUNT ) = { 5, 3, 3, 6, 5, 6, 7, 7, 7, 7, 7 };
ARR( int, sight_hab, SIGHT_COUNT ) = { NONE, NONE, NONE, NONE, NONE, NONE, HAB_WETLAND, HAB_FYNBOS, HAB_SAVANNA, HAB_KAROO, HAB_FOREST };
// SEASON_ORDER in js/core.js: wetland, forest, savanna, karoo, fynbos
ARR( int, season_rank, HAB_COUNT ) = { 2, 4, 3, 1, 0 };

int sight_progress( board_t* b, int s )
{
    int best = 0;

    if( s >= SIGHT_PATTERNS ) return corridor( b, sight_hab[ s ], false );

    if( s == SIGHT_BIGFIVE )
    {
        for( int i = 0; i < b->count; i++ )
        {
            int m = neighbor_species( b, i, NONE );
            if( b->t[ i ].token != NONE ) m = m | ( 1 << b->t[ i ].token );
            best = bv_max( best, popcount5( m ) );
        }
    }

    else if( s == SIGHT_REFUGE )
    {
        for( int i = 0; i < b->count; i++ ) if( b->t[ i ].token == ANIMAL_RHINO && is_reserve( &b->t[ i ] ) ) best++;
    }

    else if( s == SIGHT_PREDATOR )
    {
        for( int i = 0; i < b->count; i++ )
          if( b->t[ i ].token == ANIMAL_BUFFALO && ( has_neighbor_token( b, i, ANIMAL_LION ) || has_neighbor_token( b, i, ANIMAL_LEOPARD ) ) ) best++;
    }

    else if( s == SIGHT_GATHERING )
    {
        for( int i = 0; i < b->count; i++ )
        {
            if( !has_hab( &b->t[ i ], HAB_WETLAND ) ) continue;
            int c = 0;
            for( int e = 0; e < 6; e++ )
            {
                int n = nb_of( b, i, e );
                if( n != NONE && b->t[ n ].token != NONE ) c++;
            }
            best = bv_max( best, c );
        }
    }

    else if( s == SIGHT_CONSERVANCY )
    {
        for( int i = 0; i < b->count; i++ ) if( is_reserve( &b->t[ i ] ) && b->t[ i ].token != NONE ) best++;
    }

    else best = bv_min( 3, largest_group( b, ANIMAL_ELEPHANT ) ) + bv_min( 3, largest_group( b, ANIMAL_BUFFALO ) );

    return best;
}

bool sight_check( board_t* b, int s ) { return sight_progress( b, s ) >= sight_need[ s ]; }

// animals in the largest corridor of hab (owner = NONE counts everyone's)
int season_value( board_t* b, int hab, int owner )
{
    corridor( b, hab, true );
    int pts = 0;
    for( int j = 0; j < cor_len; j++ )
    {
        tile_t* t = &b->t[ cor_keys[ j ] ];
        if( t->token != NONE && ( owner == NONE || t->tb == owner ) ) pts++;
    }
    return pts;
}

// =============================================================================
//   WHOLE-BOARD SCORING
// =============================================================================

ARR( int, sc_animal, ANIMAL_COUNT );
ARR( int, sc_hab, HAB_COUNT );
int sc_animal_total;
int sc_hab_total;
int sc_total;

void score_board( board_t* b, int* cards )
{
    sc_animal_total = 0;
    sc_hab_total = 0;
    for( int a = 0; a < ANIMAL_COUNT; a++ ) { sc_animal[ a ] = score_card( b, a, cards[ a ] ); sc_animal_total += sc_animal[ a ]; }
    for( int h = 0; h < HAB_COUNT; h++ ) { sc_hab[ h ] = corridor( b, h, false ); sc_hab_total += sc_hab[ h ]; }
    sc_total = sc_animal_total + sc_hab_total;
}

// corridor majority bonuses; sizes and out are n x HAB_COUNT
void corridor_bonuses( int* sizes, int n, int* out )
{
    for( int h = 0; h < HAB_COUNT; h++ )
    {
        if( n == 1 )
        {
            out[ h ] = 0;
            if( sizes[ h ] >= 6 ) out[ h ] = 2;
            continue;
        }

        int top = -1;
        for( int i = 0; i < n; i++ ) top = bv_max( top, sizes[ i * HAB_COUNT + h ] );
        int second = -1, top_count = 0;
        for( int i = 0; i < n; i++ )
        {
            int s = sizes[ i * HAB_COUNT + h ];
            if( s == top ) top_count++;
            else second = bv_max( second, s );
        }

        for( int i = 0; i < n; i++ )
        {
            int s = sizes[ i * HAB_COUNT + h ], bonus = 0;
            if( top > 0 && s == top )
            {
                if( n == 2 ) { bonus = 3; if( top_count > 1 ) bonus = 2; }
                else { bonus = 4; if( top_count > 1 ) bonus = 3; }
            }
            else if( n > 2 && top_count == 1 && second > 0 && s == second ) bonus = 2;
            out[ i * HAB_COUNT + h ] = bonus;
        }
    }
}

// =============================================================================
//   SHARED RESERVE: herd leader takes full points, other contributors half
// =============================================================================

#define SHARED_SIGHT 7

// points for owner from a scoring group of keys worth pts, or NONE if owner has no animal in it
int herd_share( board_t* b, int* keys, int n, int owner, int pts )
{
    ARR( int, cnt, MAX_PLAYERS );
    for( int i = 0; i < MAX_PLAYERS; i++ ) cnt[ i ] = 0;
    for( int j = 0; j < n; j++ )
    {
        int o = b->t[ keys[ j ] ].tb;
        if( o >= 0 ) cnt[ o ] = cnt[ o ] + 1;
    }
    int mine = cnt[ owner ];
    if( mine == 0 ) return NONE;
    int most = 0;
    for( int i = 0; i < MAX_PLAYERS; i++ ) most = bv_max( most, cnt[ i ] );
    if( mine == most ) return pts;
    return pts / 2;
}

// cards whose shared-reserve rule differs (elephant B, rhino A)
bool card_has_shared( int animal, int v )
{
    return ( animal == ANIMAL_ELEPHANT && v == CARD_B ) || ( animal == ANIMAL_RHINO && v == CARD_A );
}

int score_card_shared( board_t* b, int animal, int owner )
{
    if( animal == ANIMAL_RHINO )
    {
        int mine = 0;
        tokens_of( b, ANIMAL_RHINO );
        for( int j = 0; j < tok_n; j++ )
          if( b->t[ tok_list[ j ] ].tb == owner && !has_neighbor_token( b, tok_list[ j ], ANIMAL_RHINO ) ) mine++;
        return lookup( T_RHINO_A, 7, mine, 4 );
    }

    // elephant B: the largest herd you have an elephant in
    groups_of( b, ANIMAL_ELEPHANT );
    int best = NONE;
    for( int g = 0; g < grp_count; g++ )
    {
        bool in = false;
        for( int j = 0; j < grp_len[ g ]; j++ ) if( b->t[ grp_keys[ grp_first[ g ] + j ] ].tb == owner ) in = true;
        if( in && ( best == NONE || grp_len[ g ] > grp_len[ best ] ) ) best = g;
    }
    if( best == NONE ) return 0;
    return herd_share( b, &grp_keys[ grp_first[ best ] ], grp_len[ best ], owner, lookup( T_ELEPHANT_B, 7, grp_len[ best ], 0 ) );
}

// per player p: sh_animal[ p*5 + a ], sh_hab[ p*5 + h ], sh_total[ p ]
ARR( int, sh_animal, MAX_PLAYERS * ANIMAL_COUNT );
ARR( int, sh_hab, MAX_PLAYERS * HAB_COUNT );
ARR( int, sh_cor_size, HAB_COUNT );
ARR( int, sh_animal_total, MAX_PLAYERS );
ARR( int, sh_hab_total, MAX_PLAYERS );
ARR( int, sh_total, MAX_PLAYERS );

void score_shared_all( board_t* b, int* cards, int n )
{
    for( int i = 0; i < n; i++ ) { sh_animal_total[ i ] = 0; sh_hab_total[ i ] = 0; }

    for( int a = 0; a < ANIMAL_COUNT; a++ )
    {
        if( card_has_shared( a, cards[ a ] ) )
        {
            for( int i = 0; i < n; i++ ) sh_animal[ i * ANIMAL_COUNT + a ] = score_card_shared( b, a, i );
        }
        else
        {
            notes_on = true;
            note_reset();
            score_card( b, a, cards[ a ] );
            notes_on = false;

            for( int i = 0; i < n; i++ )
            {
                int pts = 0;
                for( int k = 0; k < note_count; k++ )
                {
                    int share = herd_share( b, &note_keys[ note_first[ k ] ], note_len[ k ], i, note_pts[ k ] );
                    if( share != NONE ) pts += share;
                }
                sh_animal[ i * ANIMAL_COUNT + a ] = pts;
            }
        }

        for( int i = 0; i < n; i++ ) sh_animal_total[ i ] += sh_animal[ i * ANIMAL_COUNT + a ];
    }

    for( int h = 0; h < HAB_COUNT; h++ )
    {
        sh_cor_size[ h ] = corridor( b, h, true );
        for( int i = 0; i < n; i++ )
        {
            int mine = 0;
            for( int j = 0; j < cor_len; j++ ) if( b->t[ cor_keys[ j ] ].by == i ) mine++;
            sh_hab[ i * HAB_COUNT + h ] = mine;
            sh_hab_total[ i ] += mine;
        }
    }

    for( int i = 0; i < n; i++ ) sh_total[ i ] = sh_animal_total[ i ] + sh_hab_total[ i ];
}

#endif

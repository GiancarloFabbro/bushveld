// Game traces for testing the C rules against the JavaScript (rom/tests/ref-trace.js
// writes the very same text). Each traced game also yields an FNV-1a hash of its text,
// so the emulator test only has to compare hashes.
#ifndef BV_TRACE_H
#define BV_TRACE_H

#include "engine.h"

#ifdef BV_NATIVE
  #include <stdio.h>
#endif

int trace_hash;
bool trace_print;
bool trace_full;   // also trace every card's score after each turn
game_t game;

void tr_ch( int c )
{
    trace_hash = ( trace_hash ^ c ) * 16777619;
#ifdef BV_NATIVE
    if( trace_print ) putchar( c );
#endif
}

void tr_str( TEXT s )
{
    while( *s ) { tr_ch( *s ); s++; }
}

ARR( int, tr_digits, 12 );

void tr_int( int x )
{
    if( x < 0 ) { tr_ch( '-' ); x = -x; }
    int n = 0;
    do { tr_digits[ n ] = '0' + x % 10; n++; x = x / 10; } while( x > 0 );
    while( n > 0 ) { n--; tr_ch( tr_digits[ n ] ); }
}

void tr_sp() { tr_ch( ' ' ); }
void tr_nl() { tr_ch( '\n' ); }

void tr_list( int* v, int n )
{
    for( int i = 0; i < n; i++ ) { if( i > 0 ) tr_ch( ',' ); tr_int( v[ i ] ); }
}

void tr_cell( int cell )
{
    if( cell == NONE ) { tr_ch( 'x' ); return; }
    tr_int( CELL_Q( cell ) ); tr_ch( ',' ); tr_int( CELL_R( cell ) );
}

void tr_market( game_t* g )
{
    for( int i = 0; i < MARKET_SIZE; i++ )
    {
        if( i > 0 ) tr_ch( ',' );
        tr_int( g->market_tile[ i ] ); tr_ch( ':' ); tr_int( g->market_token[ i ] );
    }
}

// the standard test games: same formula as specFor() in rom/tests/ref-trace.js
void create_test_game( game_t* g, int i )
{
    int n = 1 + i % 4;
    bool shared = n > 1 && i % 3 == 0;
    ARR( int, levels, MAX_PLAYERS );
    ARR( bool, bots, MAX_PLAYERS );
    ARR( int, cards, ANIMAL_COUNT );
    for( int j = 0; j < MAX_PLAYERS; j++ ) { levels[ j ] = ( i + j ) % 3; bots[ j ] = true; }
    for( int a = 0; a < ANIMAL_COUNT; a++ ) cards[ a ] = ( i + a * 2 ) % 3;
    create_game( g, n, shared, levels, bots, cards, 1000 + i * 7, TURNS );
}

void trace_board( game_t* g, int p )
{
    board_t* b = board_of( g, p );
    tr_str( "X " ); tr_int( p ); tr_sp();
    for( int a = 0; a < ANIMAL_COUNT; a++ )
      for( int v = 0; v < 3; v++ )
      {
          if( a + v > 0 ) tr_ch( ',' );
          tr_int( score_card( b, a, v ) );
      }
    tr_sp();
    for( int h = 0; h < HAB_COUNT; h++ ) { if( h > 0 ) tr_ch( ',' ); tr_int( corridor( b, h, false ) ); }
    tr_sp();
    for( int s = 0; s < SIGHT_COUNT; s++ ) { if( s > 0 ) tr_ch( ',' ); tr_int( sight_progress( b, s ) ); }
    if( g->shared )
    {
        score_shared_all( b, g->cards, g->n );
        tr_sp();
        tr_list( sh_total, g->n );
    }
    tr_nl();
}

// ---- a traced game in steps, so the Vircon32 test can draw between turns

void trace_start( int i )
{
    game_t* g = &game;
    create_test_game( g, i );
    trace_hash = -2128831035;   // FNV offset basis 0x811C9DC5

    tr_str( "G " ); tr_int( i ); tr_sp(); tr_int( g->n ); tr_sp(); tr_int( g->shared ); tr_sp(); tr_int( g->seed ); tr_sp();
    for( int j = 0; j < g->n; j++ ) tr_int( g->levels[ j ] );
    tr_sp();
    for( int a = 0; a < ANIMAL_COUNT; a++ ) tr_int( g->cards[ a ] );
    tr_nl();
    tr_str( "S " ); tr_list( g->seasons, SEASONS_PER_GAME ); tr_sp(); tr_list( g->sightings, 3 ); tr_sp(); tr_market( g ); tr_nl();
}

// plays and traces one bot turn; returns false once the game is over
bool trace_step()
{
    game_t* g = &game;
    if( g->finished ) return false;
    {
        int p = g->current;
        bool wipe = play_bot_turn( g );
        plan_t* pl = &bot_plan;

        tr_str( "T " ); tr_int( p ); tr_sp(); tr_int( wipe ); tr_sp(); tr_int( pl->tile_idx ); tr_sp(); tr_int( pl->token_idx ); tr_sp();
        tr_cell( pl->cell ); tr_sp(); tr_int( pl->rot ); tr_sp(); tr_cell( pl->token_cell ); tr_sp();
        if( pl->chase_from == NONE ) tr_ch( 'x' );
        else { tr_cell( pl->chase_from ); tr_ch( '>' ); tr_cell( pl->chase_to ); }
        tr_sp(); tr_int( pl->v ); tr_nl();

        tr_str( "A " ); tr_int( g->rs ); tr_sp(); tr_market( g ); tr_sp(); tr_int( g->tile_bag_n ); tr_sp(); tr_int( g->token_bag_n ); tr_sp();
        tr_int( g->badges[ p ] ); tr_sp(); tr_int( g->turns[ p ] ); tr_nl();

        for( int e = 0; e < g->ev_count; e++ )
        {
            if( g->ev_type[ e ] == EVENT_SEASON ) { tr_str( "E s " ); tr_int( g->ev_a[ e ] ); tr_sp(); tr_int( g->ev_b[ e ] ); }
            else if( g->ev_type[ e ] == EVENT_SIGHTING ) { tr_str( "E k " ); tr_int( g->ev_a[ e ] ); tr_sp(); tr_int( g->ev_b[ e ] ); }
            else { tr_str( "E c " ); tr_int( g->ev_a[ e ] ); tr_sp(); tr_int( g->ev_b[ e ] ); tr_sp(); tr_cell( g->ev_c[ e ] ); tr_ch( '>' ); tr_cell( g->ev_d[ e ] ); }
            tr_nl();
        }

        if( trace_full ) trace_board( g, p );
    }
    return !g->finished;
}

// final scores; returns the game's trace hash
int trace_finish()
{
    game_t* g = &game;
    final_scores( g );
    for( int p = 0; p < g->n; p++ )
    {
        tr_str( "F " ); tr_int( p ); tr_sp(); tr_int( fs_grand[ p ] ); tr_sp(); tr_int( fs_total[ p ] ); tr_sp();
        tr_list( &fs_animal[ p * ANIMAL_COUNT ], ANIMAL_COUNT ); tr_sp(); tr_list( &fs_hab[ p * HAB_COUNT ], HAB_COUNT ); tr_sp();
        tr_int( fs_bonus_total[ p ] ); tr_sp(); tr_int( g->badges[ p ] ); tr_sp(); tr_int( fs_sight_total[ p ] ); tr_sp(); tr_int( fs_season_total[ p ] ); tr_nl();
    }

    return trace_hash;
}

// plays test game i with bots and traces it; returns the trace hash
int run_traced_game( int i )
{
    trace_start( i );
    int guard = 0;
    while( trace_step() && guard < 400 ) guard++;
    return trace_finish();
}

#endif

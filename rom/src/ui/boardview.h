// The board on screen: camera (auto zoom to fit), tile drawing, cursor navigation
// between hexes, and live scores.
#ifndef UI_BOARDVIEW_H
#define UI_BOARDVIEW_H

// board viewport (right of the Waterhole column, between the top and action bars)
#define BV_X 140
#define BV_Y 26
#define BV_W 500
#define BV_H 306

int cam_size;     // TILE_SIZE_*
int cam_x;        // world pixel shown at the viewport centre
int cam_y;
bool cam_follow;  // board bigger than the viewport even at the smallest size

void world_of( int cell, int size, int* x, int* y )
{
    hex_to_pixel( CELL_Q( cell ), CELL_R( cell ), tile_hex_px[ size ], x, y );
}

void screen_of( int cell, int* x, int* y )
{
    world_of( cell, cam_size, x, y );
    *x = *x + BV_X + BV_W / 2 - cam_x;
    *y = *y + BV_Y + BV_H / 2 - cam_y;
}

ARR( int, fit_cells, GRID_CELLS );

// zoom to the largest tile size at which the board and the spaces around it fit
void camera_fit( board_t* b, int focus )
{
    int n = open_spots( b, fit_cells );
    for( int i = 0; i < b->count; i++ ) { fit_cells[ n ] = b->t[ i ].cell; n++; }

    for( int size = TILE_SIZE_LG; size >= TILE_SIZE_SM; size-- )
    {
        int x0 = 99999, y0 = 99999, x1 = -99999, y1 = -99999;
        for( int i = 0; i < n; i++ )
        {
            int x, y;
            world_of( fit_cells[ i ], size, &x, &y );
            x0 = bv_min( x0, x ); x1 = bv_max( x1, x ); y0 = bv_min( y0, y ); y1 = bv_max( y1, y );
        }
        int px = tile_hex_px[ size ];
        int w = x1 - x0 + px * 2, h = y1 - y0 + px * 2 + px / 2;
        cam_size = size;
        cam_x = ( x0 + x1 ) / 2;
        cam_y = ( y0 + y1 ) / 2;
        cam_follow = false;
        if( w <= BV_W && h <= BV_H ) return;
    }

    cam_follow = true;
    if( focus != NONE ) world_of( focus, cam_size, &cam_x, &cam_y );
}

// keep a cell comfortably inside the viewport when the board doesn't fit
void camera_follow( int cell )
{
    if( !cam_follow || cell == NONE ) return;
    int x, y;
    world_of( cell, cam_size, &x, &y );
    int mx = BV_W / 2 - 60, my = BV_H / 2 - 50;
    if( x < cam_x - mx ) cam_x = x + mx;
    if( x > cam_x + mx ) cam_x = x - mx;
    if( y < cam_y - my ) cam_y = y + my;
    if( y > cam_y + my ) cam_y = y - my;
}

bool on_screen( int x, int y )
{
    int m = 50;
    return x > BV_X - m && x < BV_X + BV_W + m && y > BV_Y - m && y < BV_Y + BV_H + m;
}

void draw_board_tiles( game_t* g, board_t* b )
{
    for( int i = 0; i < b->count; i++ )
    {
        tile_t* t = &b->t[ i ];
        int x, y;
        screen_of( t->cell, &x, &y );
        if( !on_screen( x, y ) ) continue;
        int h2 = NO_HABITAT;
        if( t->nhab == 2 ) h2 = t->hab[ 1 ];
        int owner = NO_OWNER;
        if( g->shared && t->token != NONE && t->tb >= 0 ) owner = player_color[ t->tb ];
        draw_tile( cam_size, x, y, t->hab[ 0 ], h2, t->rot, t->animals, t->nanimals, t->token, owner );
        if( g->shared && t->by >= 0 ) draw_owner_flag( cam_size, x, y, player_color[ t->by ] );
    }
}

void highlight_cell( int cell, bool filled, int color )
{
    int x, y;
    screen_of( cell, &x, &y );
    if( on_screen( x, y ) ) draw_hex_highlight( cam_size, x, y, filled, color );
}

// pulsing 0..255
int pulse( int speed )
{
    return 128 + (int)( 127 * sin( frame * 0.01 * speed ) );
}

void draw_floaters()
{
    for( int i = 0; i < FLOATER_MAX; i++ )
    {
        if( floater_time[ i ] <= 0 ) continue;
        floater_time[ i ] = floater_time[ i ] - 1;
        int x, y;
        screen_of( floater_cell[ i ], &x, &y );
        int t = 100 - floater_time[ i ];
        int alpha = 255;
        if( floater_time[ i ] < 25 ) alpha = floater_time[ i ] * 10;
        int* s = &floater_text[ i * 48 ];
        int w = text_width( &font_body_lg, s ) + 12;
        y = y - 20 - t / 3;
        fill_rect( x - w / 2, y, w, 22, with_alpha( make_color_rgb( 40, 24, 10 ), alpha * 4 / 5 ) );
        text_center( &font_body_lg, x, y + 1, s, with_alpha( C_GOLD, alpha ) );
    }
}

// ---- cursor navigation: the nearest cell in the pressed direction
int nav_pick( int from, int* cells, int n, int dx, int dy )
{
    if( n == 0 ) return NONE;
    if( from == NONE ) return cells[ 0 ];
    int fx, fy;
    world_of( from, TILE_SIZE_LG, &fx, &fy );
    int best = NONE, best_score = 0;

    for( int i = 0; i < n; i++ )
    {
        if( cells[ i ] == from ) continue;
        int x, y;
        world_of( cells[ i ], TILE_SIZE_LG, &x, &y );
        int vx = x - fx, vy = y - fy;
        int along = vx * dx + vy * dy;
        if( along <= 0 ) continue;
        int perp = bv_abs( vx * dy - vy * dx );
        int score = along + perp;
        if( best == NONE || score < best_score ) { best = cells[ i ]; best_score = score; }
    }

    if( best == NONE ) return from;
    return best;
}

bool cell_in( int cell, int* cells, int n )
{
    for( int i = 0; i < n; i++ ) if( cells[ i ] == cell ) return true;
    return false;
}

// the cell of a list nearest to the middle of the current view
int nearest_to_view( int* cells, int n )
{
    int best = NONE, bd = 0;
    for( int i = 0; i < n; i++ )
    {
        int x, y;
        world_of( cells[ i ], cam_size, &x, &y );
        int d = bv_abs( x - cam_x ) + bv_abs( y - cam_y );
        if( best == NONE || d < bd ) { best = cells[ i ]; bd = d; }
    }
    return best;
}

// =============================================================================
//   LIVE SCORES (top bar, Field Guide)
// =============================================================================

ARR( int, live_total, MAX_PLAYERS );
ARR( int, live_cards, MAX_PLAYERS );
ARR( int, live_habs, MAX_PLAYERS );
ARR( int, live_seasons, MAX_PLAYERS );
ARR( int, live_sights, MAX_PLAYERS );
bool live_dirty;

// board score (cards + corridors) of player p, as scoreFor() in js/core.js
int score_for( game_t* g, board_t* b, int p )
{
    if( g->shared )
    {
        score_shared_all( b, g->cards, g->n );
        return sh_total[ p ];
    }
    score_board( b, g->cards );
    return sc_total;
}

void update_live( game_t* g )
{
    if( !live_dirty ) return;
    live_dirty = false;
    if( g->shared ) score_shared_all( &g->boards[ 0 ], g->cards, g->n );

    for( int p = 0; p < g->n; p++ )
    {
        if( g->shared ) { live_cards[ p ] = sh_animal_total[ p ]; live_habs[ p ] = sh_hab_total[ p ]; }
        else { score_board( &g->boards[ p ], g->cards ); live_cards[ p ] = sc_animal_total; live_habs[ p ] = sc_hab_total; }
        live_seasons[ p ] = 0;
        for( int s = 0; s < SEASONS_PER_GAME; s++ ) live_seasons[ p ] += g->season_pts[ p * SEASONS_PER_GAME + s ];
        live_sights[ p ] = 0;
        for( int s = 0; s < 3; s++ ) live_sights[ p ] += sighting_points( g, s, p );
        live_total[ p ] = live_cards[ p ] + live_habs[ p ] + g->badges[ p ] + live_seasons[ p ] + live_sights[ p ];
    }
}

#endif

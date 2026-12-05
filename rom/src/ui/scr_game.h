// The game screen: turn flow for humans (gamepad) and bots, market, board cursor,
// Ranger badge actions, Predator's Chase, events, Field Guide and pause menu.
#ifndef UI_SCR_GAME_H
#define UI_SCR_GAME_H

game_t G;
ARR( int, pname, MAX_PLAYERS * 16 );
int* name_of( int p ) { return &pname[ p * 16 ]; }
bool opt_hints;
bool opt_fast;
int rules_return;          // screen to go back to from How to play

// setup choices (also "play again")
int su_n;
ARR( int, su_type, MAX_PLAYERS );   // 0 human, 1..3 bot easy/normal/hard
bool su_shared;
ARR( int, su_cards, ANIMAL_COUNT );

// =============================================================================
//   SAVES (memory card): signature, header, names, game
// =============================================================================

#define SAVE_VERSION 3
#define SAVE_AT_HEADER 20
#define SAVE_AT_NAMES  100
#define SAVE_AT_GAME   200
ARR( int, save_hdr, 32 );   // version, has_game, best, best_rank, sound, hints, fast, su_n, su_type x4, shared, cards x5
bool card_ok;
game_signature save_sig;
int best_score;
int best_rank;
bool has_saved_game;

void write_header()
{
    if( !card_ok ) return;
    save_hdr[ 0 ] = SAVE_VERSION;
    save_hdr[ 1 ] = has_saved_game;
    save_hdr[ 2 ] = best_score;
    save_hdr[ 3 ] = best_rank;
    save_hdr[ 4 ] = sound_on;
    save_hdr[ 5 ] = opt_hints;
    save_hdr[ 6 ] = opt_fast;
    save_hdr[ 7 ] = su_n;
    for( int i = 0; i < MAX_PLAYERS; i++ ) save_hdr[ 8 + i ] = su_type[ i ];
    save_hdr[ 12 ] = su_shared;
    for( int a = 0; a < ANIMAL_COUNT; a++ ) save_hdr[ 13 + a ] = su_cards[ a ];
    card_write_data( save_hdr, SAVE_AT_HEADER, 32 );
}

void init_save()
{
    // defaults
    best_score = 0; best_rank = NONE; has_saved_game = false;
    sound_on = true; opt_hints = true; opt_fast = false;
    su_n = 2; su_type[ 0 ] = 0; su_type[ 1 ] = 2; su_type[ 2 ] = 2; su_type[ 3 ] = 2; su_shared = false;
    for( int a = 0; a < ANIMAL_COUNT; a++ ) su_cards[ a ] = CARD_A;

    int* id = "BUSHVELD SAVE 3";
    for( int i = 0; i < 20; i++ ) save_sig[ i ] = 0;
    for( int i = 0; id[ i ]; i++ ) save_sig[ i ] = id[ i ];

    card_ok = card_is_connected();
    if( !card_ok ) return;
    if( card_signature_matches( &save_sig ) )
    {
        card_read_data( save_hdr, SAVE_AT_HEADER, 32 );
        if( save_hdr[ 0 ] == SAVE_VERSION )
        {
            has_saved_game = save_hdr[ 1 ];
            best_score = save_hdr[ 2 ]; best_rank = save_hdr[ 3 ];
            sound_on = save_hdr[ 4 ]; opt_hints = save_hdr[ 5 ]; opt_fast = save_hdr[ 6 ];
            su_n = save_hdr[ 7 ];
            for( int i = 0; i < MAX_PLAYERS; i++ ) su_type[ i ] = save_hdr[ 8 + i ];
            su_shared = save_hdr[ 12 ];
            for( int a = 0; a < ANIMAL_COUNT; a++ ) su_cards[ a ] = save_hdr[ 13 + a ];
        }
    }
    else if( card_is_empty() )
    {
        card_write_signature( &save_sig );
        write_header();
    }
    else card_ok = false;   // another game's card: leave it alone
}

void save_game()
{
    if( !card_ok ) return;
    has_saved_game = !G.finished;
    write_header();
    if( G.finished ) return;
    card_write_data( pname, SAVE_AT_NAMES, MAX_PLAYERS * 16 );
    card_write_data( &G, SAVE_AT_GAME, sizeof( game_t ) );
}

bool load_game()
{
    if( !card_ok || !has_saved_game ) return false;
    card_read_data( pname, SAVE_AT_NAMES, MAX_PLAYERS * 16 );
    card_read_data( &G, SAVE_AT_GAME, sizeof( game_t ) );
    snap = G;
    return true;
}

// =============================================================================
//   GAME SCREEN STATE
// =============================================================================

#define GM_HUMAN 0
#define GM_BOT   1
#define GM_WAIT  2
#define GM_OVER  3

#define MODE_NONE 0
#define MODE_PICK 1
#define MODE_CULL 2
#define MODE_MOVE 3

#define DLG_NONE    0
#define DLG_OVERPOP 1
#define DLG_BADGE   2

int gm_state;
int gm_timer;
int view;              // whose board is on screen
int mode;
int dialog;
int dlg_sel;
bool show_guide;
int guide_p;
int guide_sel;          // Field Guide topic
#define GUIDE_ITEMS 10
bool show_pause;
int pause_sel;

int mkt_sel;           // market row under the cursor
int pick_tile;         // free pick: chosen tile row (or NONE)
int cull_mask;         // badge cull: market rows to replace
int move_from;         // badge move / chase: chosen animal cell (or NONE)
int cursor;            // board cursor cell
int cur_rot;
int last_tile;         // highlights of the last move
int last_token;
int seen_facts;        // animals whose field note was shown (bit mask)

// bot turn
int bot_step;
int bot_ti;
int bot_ki;
int bot_before;

// interactive cells and their point previews
#define MAX_SPOTS 256
ARR( int, spots, MAX_SPOTS );
ARR( int, spot_val, MAX_SPOTS );
ARR( int, spot_icon, MAX_SPOTS );    // UI region shown with the preview, or NONE
int nspots;
ARR( int, prev_before, HAB_COUNT );  // tile placement: corridor sizes before
ARR( int, prev_after, HAB_COUNT );

int* animal_article( int a ) { if( a == ANIMAL_ELEPHANT ) return "an "; return "a "; }

int humans()
{
    int h = 0;
    for( int i = 0; i < G.n; i++ ) if( !G.bots[ i ] ) h++;
    return h;
}

board_t* cur_board() { return board_of( &G, G.current ); }

int owner_filter( int p ) { if( G.shared ) return p; return NONE; }

int current_season_idx( int p )
{
    return bv_min( 3, bv_min( G.turns[ p ], G.turns_per_player - 1 ) / SEASON_LEN );
}

// =============================================================================
//   POINT PREVIEWS
// =============================================================================

bool sight_open( int s, int p )
{
    if( G.shared ) return G.claim_n[ s ] == 0;
    return !has_claimed( &G, s, p );
}

ARR( bool, sight_before, 3 );
int season_before;

void preview_base( board_t* b, int p )
{
    for( int s = 0; s < 3; s++ ) sight_before[ s ] = sight_check( b, G.sightings[ s ] );
    season_before = season_value( b, G.seasons[ current_season_idx( p ) ], owner_filter( p ) );
}

// score change for player p on board b relative to base; sets preview_icon
int preview_icon;
int preview_gain( board_t* b, int p, int base )
{
    int d = score_for( &G, b, p ) - base;
    preview_icon = NONE;
    for( int s = 0; s < 3; s++ )
      if( sight_open( s, p ) && !sight_before[ s ] && sight_check( b, G.sightings[ s ] ) )
      {
          d += sighting_value( &G, s, p );
          preview_icon = R_UI_BINO;
      }
    int sea = season_value( b, G.seasons[ current_season_idx( p ) ], owner_filter( p ) ) - season_before;
    if( sea != 0 && preview_icon == NONE ) preview_icon = R_UI_SEASON_0 + season_icon[ G.seasons[ current_season_idx( p ) ] ];
    return d + sea;
}

// previews for settling the drawn animal on each spot
void previews_token()
{
    board_t* b = cur_board();
    int p = G.current;
    int base = score_for( &G, b, p );
    preview_base( b, p );
    for( int i = 0; i < nspots; i++ )
    {
        tile_t* t = &b->t[ b->at[ spots[ i ] ] ];
        int old_tb = t->tb;
        t->token = G.ts_token; t->tb = p;
        spot_val[ i ] = preview_gain( b, p, base );
        if( is_reserve( t ) ) spot_val[ i ] += 1;
        spot_icon[ i ] = preview_icon;
        t->token = NONE; t->tb = old_tb;
    }
}

// previews for moving the animal at `from` (badge move, chase) to each spot
void previews_move( int from )
{
    board_t* b = cur_board();
    int p = G.current;
    int base = score_for( &G, b, p );
    preview_base( b, p );
    tile_t* f = &b->t[ b->at[ from ] ];
    for( int i = 0; i < nspots; i++ )
    {
        tile_t* t = &b->t[ b->at[ spots[ i ] ] ];
        int animal = f->token, owner = f->tb, old_tb = t->tb;
        t->token = animal; t->tb = owner; f->token = NONE; f->tb = NONE;
        spot_val[ i ] = preview_gain( b, p, base );
        spot_icon[ i ] = preview_icon;
        f->token = animal; f->tb = owner; t->token = NONE; t->tb = old_tb;
    }
}

// =============================================================================
//   TILE PLACEMENT HELPERS
// =============================================================================

int best_rotation( board_t* b, tile_t* tile, int cell )
{
    if( is_reserve( tile ) ) return 0;
    int best = 0, bv = -1;
    for( int r = 0; r < 6; r++ )
    {
        int i = board_add( b, tile, cell, r, G.current );
        int hv = 0, m = 0;
        for( int h = 0; h < HAB_COUNT; h++ ) hv += corridor( b, h, false );
        for( int e = 0; e < 6; e++ )
        {
            int nb = nb_of( b, i, e );
            if( nb != NONE && edge_hab( &b->t[ i ], e ) == edge_hab( &b->t[ nb ], ( e + 3 ) % 6 ) ) m++;
        }
        board_pop( b );
        if( hv * 10 + m > bv ) { bv = hv * 10 + m; best = r; }
    }
    return best;
}

void update_tile_preview()
{
    board_t* b = cur_board();
    tile_t* tile = &box[ G.ts_tile ];
    for( int h = 0; h < HAB_COUNT; h++ ) prev_before[ h ] = corridor( b, h, false );
    board_add( b, tile, cursor, cur_rot, G.current );
    for( int h = 0; h < HAB_COUNT; h++ ) prev_after[ h ] = corridor( b, h, false );
    board_pop( b );
}

void move_tile_cursor( int cell )
{
    cursor = cell;
    cur_rot = best_rotation( cur_board(), &box[ G.ts_tile ], cursor );
    camera_follow( cursor );
    update_tile_preview();
}

// =============================================================================
//   ENTERING EACH STEP OF A HUMAN TURN
// =============================================================================

void enter_choose()
{
    mode = MODE_NONE;
    pick_tile = NONE;
    cull_mask = 0;
    move_from = NONE;
    nspots = 0;
    if( G.market_tile[ mkt_sel ] == NONE )
      for( int i = 0; i < MARKET_SIZE; i++ ) if( G.market_tile[ i ] != NONE ) { mkt_sel = i; break; }
}

void enter_tile()
{
    view = G.current;
    board_t* b = cur_board();
    nspots = open_spots( b, spots );
    camera_fit( b, NONE );
    int start = nearest_to_view( spots, nspots );
    if( last_tile != NONE && cell_in( last_tile, spots, nspots ) ) start = last_tile;
    move_tile_cursor( start );
}

void enter_token()
{
    board_t* b = cur_board();
    ARR( int, idx, MAX_TILES );
    int n = token_spots( b, G.ts_token, idx );
    nspots = n;
    for( int i = 0; i < n; i++ ) spots[ i ] = b->t[ idx[ i ] ].cell;
    if( opt_hints ) previews_token();
    cursor = NONE;
    if( n > 0 )
    {
        // start on the best preview
        int best = 0;
        for( int i = 1; i < n; i++ ) if( spot_val[ i ] > spot_val[ best ] ) best = i;
        cursor = spots[ best ];
        if( !opt_hints ) cursor = nearest_to_view( spots, n );
        camera_follow( cursor );
    }
}

// chase: choose which rival animal to chase (move_from = NONE) or where to (move_from set)
void enter_chase()
{
    chase_options( &G );
    board_t* b = cur_board();
    nspots = 0;
    if( move_from == NONE )
    {
        for( int o = 0; o < chase_n; o++ ) { spots[ nspots ] = b->t[ chase_from[ o ] ].cell; spot_icon[ nspots ] = NONE; nspots++; }
        cursor = spots[ 0 ];
    }
    else
    {
        int opt = 0;
        for( int o = 0; o < chase_n; o++ ) if( b->t[ chase_from[ o ] ].cell == move_from ) opt = o;
        for( int j = 0; j < chase_ntos[ opt ]; j++ ) { spots[ nspots ] = b->t[ chase_tos[ opt * MAX_TILES + j ] ].cell; nspots++; }
        if( opt_hints ) previews_move( move_from );
        cursor = spots[ 0 ];
    }
    camera_follow( cursor );
}

// badge move: choose an animal (move_from = NONE) or its new tile
void enter_move()
{
    board_t* b = cur_board();
    nspots = 0;
    ARR( int, idx, MAX_TILES );
    if( move_from == NONE )
    {
        for( int i = 0; i < b->count; i++ )
          if( b->t[ i ].token != NONE && token_spots( b, b->t[ i ].token, idx ) > 0 ) { spots[ nspots ] = b->t[ i ].cell; spot_icon[ nspots ] = NONE; nspots++; }
    }
    else
    {
        int n = token_spots( b, b->t[ b->at[ move_from ] ].token, idx );
        for( int i = 0; i < n; i++ ) { spots[ nspots ] = b->t[ idx[ i ] ].cell; nspots++; }
        if( opt_hints ) previews_move( move_from );
    }
    cursor = NONE;
    if( nspots > 0 ) { cursor = nearest_to_view( spots, nspots ); camera_follow( cursor ); }
}

// =============================================================================
//   TURN FLOW
// =============================================================================

void begin_turn();

int total_with_badges( int p )
{
    return score_for( &G, board_of( &G, p ), p ) + G.badges[ p ];
}

// "+5 Pride": the change and the card that gained most
ARR( int, gain_before, ANIMAL_COUNT );
void cards_snapshot( int p, int* out )
{
    board_t* b = board_of( &G, p );
    if( G.shared ) { score_shared_all( b, G.cards, G.n ); for( int a = 0; a < ANIMAL_COUNT; a++ ) out[ a ] = sh_animal[ p * ANIMAL_COUNT + a ]; }
    else { score_board( b, G.cards ); for( int a = 0; a < ANIMAL_COUNT; a++ ) out[ a ] = sc_animal[ a ]; }
}

void gain_floater( int cell, int p, int before, int* label_suffix )
{
    ARR( int, after, ANIMAL_COUNT );
    cards_snapshot( p, after );
    int d = total_with_badges( p ) - before;
    int best = NONE, bd = 0;
    for( int a = 0; a < ANIMAL_COUNT; a++ ) if( after[ a ] - gain_before[ a ] > bd ) { bd = after[ a ] - gain_before[ a ]; best = a; }
    sb_clear();
    if( d == 0 ) sb_add( "+-0" );
    else sb_signed( d );
    if( label_suffix[ 0 ] ) { sb_ch( ' ' ); sb_add( label_suffix ); }
    else if( best != NONE ) { sb_ch( ' ' ); sb_add( card_name[ best * 3 + G.cards[ best ] ] ); }
    floater( cell, sb );
}

int announce_player;   // the player whose turn produced G's events

void announce_events()
{
    for( int e = 0; e < G.ev_count; e++ )
    {
        int p = announce_player;
        int type = G.ev_type[ e ];
        bool big = view == p || !G.bots[ p ];

        if( type == EVENT_CHASE )
        {
            if( p != view )
            {
                sb_clear(); sb_add( name_of( p ) ); sb_add( " chased " );
                if( G.ev_b[ e ] == view && !G.bots[ view ] ) sb_add( "your " );
                else { sb_add( name_of( G.ev_b[ e ] ) ); sb_add( "'s " ); }
                sb_add( animal_lower[ G.ev_a[ e ] ] ); sb_add( " away!" );
                toast( sb );
            }
        }
        else if( type == EVENT_SIGHTING )
        {
            sb_clear(); sb_add( name_of( p ) ); sb_add( " - " ); sb_add( sight_name[ G.ev_a[ e ] ] ); sb_add( " +" ); sb_num( G.ev_b[ e ] );
            if( big ) { banner( "Sighting!", sb, R_UI_BINO ); sfx( SND_SIGHTING ); }
            else toast( sb );
        }
        else
        {
            int hab = G.seasons[ G.ev_a[ e ] ];
            ARR( int, title, 64 );
            str_copy( title, season_name[ hab ], 40 );
            int n = str_len( title );
            int* ends = " ends";
            for( int i = 0; ends[ i ]; i++ ) { title[ n ] = ends[ i ]; n++; }
            title[ n ] = 0;
            sb_clear(); sb_add( name_of( p ) ); sb_add( ": +" ); sb_num( G.ev_b[ e ] ); sb_add( " for animals in the " ); sb_add( hab_name[ hab ] ); sb_add( " corridor" );
            if( big ) { banner( title, sb, R_UI_SEASON_0 + season_icon[ hab ] ); sfx( SND_SWELL ); }
            else toast( sb );
        }
    }
}

void maybe_fact( int animal )
{
    if( seen_facts & ( 1 << animal ) ) return;
    seen_facts = seen_facts | ( 1 << animal );
    sb_clear(); sb_add( "Field note: " ); sb_add( animal_fact[ animal ] );
    toast( sb );
}

// called once a turn has finished (G.current may already be the next player)
void after_turn( int prev )
{
    announce_player = prev;
    announce_events();
    live_dirty = true;
    save_game();
    gm_state = GM_WAIT;
    gm_timer = 45;
    if( opt_fast ) gm_timer = 18;
    mode = MODE_NONE;
    nspots = 0;
}

void begin_turn()
{
    live_dirty = true;
    mode = MODE_NONE;
    dialog = DLG_NONE;
    move_from = NONE;
    nspots = 0;

    if( G.finished ) { gm_state = GM_OVER; return; }

    if( G.bots[ G.current ] )
    {
        gm_state = GM_BOT;
        bot_step = 0;
        gm_timer = 30;
        if( opt_fast ) gm_timer = 8;
        bot_ti = NONE; bot_ki = NONE;
        // with one human at the table, keep their reserve on screen
        if( !G.shared && humans() != 1 && view != G.current ) { view = G.current; camera_fit( board_of( &G, view ), NONE ); }
        return;
    }

    gm_state = GM_HUMAN;
    last_tile = NONE; last_token = NONE;
    if( view != G.current ) { view = G.current; camera_fit( board_of( &G, view ), NONE ); }
    if( humans() > 1 )
    {
        sb_clear(); sb_add( name_of( G.current ) ); sb_add( "'s turn" );
        toast( sb );
        sfx( SND_TURN );
    }
    enter_choose();
    if( overpop_animal( &G ) != NONE ) { dialog = DLG_OVERPOP; }
}

void finish_human_token( int r, int cell, int animal, int before, bool reserve )
{
    last_token = cell;
    sfx( SND_TOKEN );
    animal_call( animal );
    gain_floater( cell, G.current, before, "" );
    if( reserve ) { sfx( SND_BADGE ); toast( "Reserve filled - Ranger badge earned!" ); }
    live_dirty = true;

    if( r == 2 )
    {
        sb_clear(); sb_add( "Your " ); sb_add( animal_lower[ animal ] ); sb_add( " can chase a rival's animal away - pick one, or skip." );
        toast( sb );
        move_from = NONE;
        enter_chase();
        return;
    }
    maybe_fact( animal );
}

void start_new_game( int seed )
{
    ARR( int, levels, MAX_PLAYERS );
    ARR( bool, bots, MAX_PLAYERS );
    int nh = 0;
    for( int i = 0; i < su_n; i++ ) if( su_type[ i ] == 0 ) nh++;
    int used = 0, hi = 0;
    for( int i = 0; i < su_n; i++ )
    {
        bots[ i ] = su_type[ i ] > 0;
        levels[ i ] = LEVEL_NORMAL;
        if( bots[ i ] )
        {
            levels[ i ] = su_type[ i ] - 1;
            int k = ( seed + used * 3 ) % 10;
            str_copy( name_of( i ), bot_names[ k ], 16 );
            used++;
        }
        else
        {
            hi++;
            if( nh == 1 ) str_copy( name_of( i ), "You", 16 );
            else { sb_clear(); sb_add( "Player " ); sb_num( hi ); str_copy( name_of( i ), sb, 16 ); }
        }
    }
    create_game( &G, su_n, su_shared, levels, bots, su_cards, seed, TURNS );

    view = 0;
    for( int i = 0; i < G.n; i++ ) if( !G.bots[ i ] ) { view = i; break; }
    mkt_sel = 0;
    seen_facts = 0;
    bot_ti = NONE; bot_ki = NONE;
    last_tile = NONE; last_token = NONE;
    show_guide = false; show_pause = false;
    clear_effects();
    camera_fit( board_of( &G, view ), NONE );
    screen = SCR_GAME;
    sfx( SND_DRUM );
    if( G.shared ) toast( "One reserve, shared by all. Lead the herds - and keep an eye on the predators." );
    else if( G.n == 1 ) toast( "Welcome, ranger. 20 turns to build the finest reserve in the land." );
    else
    {
        sb_clear(); sb_add( "Safari begins! " ); sb_add( name_of( G.current ) );
        if( name_of( G.current )[ 0 ] == 'Y' && name_of( G.current )[ 1 ] == 'o' && name_of( G.current )[ 2 ] == 'u' && name_of( G.current )[ 3 ] == 0 ) sb_add( " go first." );
        else sb_add( " goes first." );
        toast( sb );
    }
    save_game();
    begin_turn();
}

void resume_game()
{
    if( !load_game() ) return;
    view = G.current;
    if( G.bots[ view ] ) for( int i = 0; i < G.n; i++ ) if( !G.bots[ i ] ) { view = i; break; }
    mkt_sel = 0;
    seen_facts = 0;
    bot_ti = NONE; bot_ki = NONE;
    last_tile = NONE; last_token = NONE;
    show_guide = false; show_pause = false;
    clear_effects();
    camera_fit( board_of( &G, view ), NONE );
    screen = SCR_GAME;
    toast( "Welcome back, ranger." );
    begin_turn();
}

// =============================================================================
//   BOT TURNS (one step per call, so the screen keeps updating between steps)
// =============================================================================

void update_bot()
{
    if( gm_timer > 0 ) { gm_timer--; return; }
    int p = G.current;
    board_t* b = board_of( &G, p );
    int delay = 40;
    if( opt_fast ) delay = 12;

    if( bot_step == 0 )
    {
        if( bot_wants_overpop( &G ) )
        {
            do_overpop_wipe( &G );
            sfx( SND_WIPE );
            sb_clear(); sb_add( name_of( p ) ); sb_add( " scatters a crowded herd at the waterhole" ); toast( sb );
            gm_timer = delay;
        }
        bot_step = 1;
        return;
    }

    if( bot_step == 1 )
    {
        // the "tracking..." message has been on screen for at least a frame: think now
        plan_bot_turn( &G );
        bot_ti = bot_plan.tile_idx;
        bot_ki = bot_plan.token_idx;
        sfx( SND_SELECT );
        bot_step = 2;
        gm_timer = delay + delay / 2;
        return;
    }

    if( bot_step == 2 )
    {
        bot_before = total_with_badges( p );
        cards_snapshot( p, gain_before );
        choose( &G, bot_ti, bot_ki );
        if( bot_ti != bot_ki ) { sb_clear(); sb_add( name_of( p ) ); sb_add( " spends a Ranger badge on a free pick" ); toast( sb ); }
        place_tile( &G, bot_plan.cell, bot_plan.rot );
        last_tile = bot_plan.cell; last_token = NONE;
        sfx( SND_TILE );
        if( view == p || G.shared ) { camera_fit( b, NONE ); camera_follow( last_tile ); }
        bot_ti = NONE; bot_ki = NONE;
        bot_step = 3;
        gm_timer = delay;
        return;
    }

    // step 3: the animal
    int animal = G.ts_token;
    ARR( int, idx, MAX_TILES );
    int ns = token_spots( b, animal, idx );
    bool placed = false;
    if( bot_plan.token_cell != NONE && spots_contain( idx, ns, b->at[ bot_plan.token_cell ] ) )
    {
        int r = place_token( &G, bot_plan.token_cell );
        placed = true;
        last_token = bot_plan.token_cell;
        sfx( SND_TOKEN );
        if( r == 2 )
        {
            if( !( bot_plan.chase_from != NONE && do_chase( &G, bot_plan.chase_from, bot_plan.chase_to ) ) ) skip_chase( &G );
            else { last_token = bot_plan.chase_to; sfx( SND_WIPE ); animal_call( animal ); }
        }
        if( view == p || G.shared ) gain_floater( bot_plan.token_cell, p, bot_before, "" );
        else
        {
            int d = total_with_badges( p ) - bot_before;
            sb_clear(); sb_add( name_of( p ) ); sb_add( " settled " ); sb_add( animal_article( animal ) ); sb_add( animal_lower[ animal ] ); sb_add( " " ); sb_signed( d );
            toast( sb );
        }
    }
    else
    {
        discard_token( &G );
        if( view != p ) { sb_clear(); sb_add( name_of( p ) ); sb_add( " released " ); sb_add( animal_article( animal ) ); sb_add( animal_lower[ animal ] ); toast( sb ); }
    }
    after_turn( p );
}

// =============================================================================
//   HUMAN INPUT
// =============================================================================

void cycle_view( int d )
{
    if( G.shared || G.n < 2 ) return;
    view = ( view + d + G.n ) % G.n;
    camera_fit( board_of( &G, view ), NONE );
    sfx( SND_SELECT );
}

void undo_turn()
{
    restart_turn( &G );
    sfx( SND_ROTATE );
    last_tile = NONE; last_token = NONE;
    live_dirty = true;
    enter_choose();
}

void market_move( int dy )
{
    for( int k = 0; k < MARKET_SIZE; k++ )
    {
        mkt_sel = ( mkt_sel + dy + MARKET_SIZE ) % MARKET_SIZE;
        if( mode == MODE_CULL || ( mode == MODE_PICK && pick_tile != NONE ) )
        {
            if( G.market_token[ mkt_sel ] != NONE ) break;
        }
        else if( G.market_tile[ mkt_sel ] != NONE ) break;
    }
    sfx( SND_SELECT );
}

void do_choose( int ti, int ki )
{
    if( !choose( &G, ti, ki ) ) { sfx( SND_ERROR ); return; }
    if( ti != ki ) toast( "Ranger badge spent - free pick!" );
    sfx( SND_SELECT );
    mode = MODE_NONE;
    enter_tile();
}

void update_choose()
{
    int dy = dir_y();

    if( mode == MODE_MOVE )
    {
        int dx = dir_x();
        if( dx != 0 || dy != 0 ) { int c = nav_pick( cursor, spots, nspots, dx, dy ); if( c != cursor ) { cursor = c; camera_follow( c ); sfx( SND_SELECT ); } }
        if( hit( in_b ) )
        {
            if( move_from != NONE ) { move_from = NONE; enter_move(); }
            else { mode = MODE_NONE; nspots = 0; }
            sfx( SND_SELECT );
        }
        else if( hit( in_a ) && cursor != NONE )
        {
            if( move_from == NONE ) { move_from = cursor; enter_move(); sfx( SND_SELECT ); }
            else
            {
                board_t* b = cur_board();
                int animal = b->t[ b->at[ move_from ] ].token;
                int before = total_with_badges( G.current );
                cards_snapshot( G.current, gain_before );
                if( relocate( &G, move_from, cursor ) )
                {
                    last_token = cursor;
                    sfx( SND_TOKEN ); animal_call( animal );
                    gain_floater( cursor, G.current, before, "moved" );
                    live_dirty = true;
                    snap = G;
                    save_game();
                }
                else sfx( SND_ERROR );
                mode = MODE_NONE; move_from = NONE; nspots = 0;
            }
        }
        return;
    }

    if( dy != 0 ) market_move( dy );

    if( mode == MODE_PICK )
    {
        if( hit( in_b ) ) { if( pick_tile != NONE ) pick_tile = NONE; else mode = MODE_NONE; sfx( SND_SELECT ); return; }
        if( hit( in_a ) )
        {
            if( pick_tile == NONE ) { if( G.market_tile[ mkt_sel ] != NONE ) { pick_tile = mkt_sel; sfx( SND_SELECT ); market_move( 0 ); } else sfx( SND_ERROR ); }
            else do_choose( pick_tile, mkt_sel );
        }
        return;
    }

    if( mode == MODE_CULL )
    {
        if( hit( in_b ) ) { mode = MODE_NONE; cull_mask = 0; sfx( SND_SELECT ); return; }
        if( hit( in_a ) && G.market_token[ mkt_sel ] != NONE ) { cull_mask = cull_mask ^ ( 1 << mkt_sel ); sfx( SND_SELECT ); }
        if( hit( in_x ) && cull_mask != 0 )
        {
            ARR( int, idx, MARKET_SIZE );
            int n = 0;
            for( int i = 0; i < MARKET_SIZE; i++ ) if( cull_mask & ( 1 << i ) ) { idx[ n ] = i; n++; }
            if( badge_cull( &G, idx, n ) ) { sfx( SND_WIPE ); toast( "Ranger badge spent - new animals arrive" ); save_game(); }
            mode = MODE_NONE; cull_mask = 0;
        }
        return;
    }

    // plain choosing
    if( hit( in_a ) ) { if( G.market_tile[ mkt_sel ] != NONE ) do_choose( mkt_sel, mkt_sel ); else sfx( SND_ERROR ); return; }
    if( hit( in_x ) )
    {
        if( G.badges[ G.current ] > 0 ) { dialog = DLG_BADGE; dlg_sel = 0; sfx( SND_SELECT ); }
        else { sfx( SND_ERROR ); toast( "No Ranger badges yet - settle animals on Reserve tiles to earn them." ); }
        return;
    }
    if( hit( in_l ) ) cycle_view( -1 );
    if( hit( in_r ) ) cycle_view( 1 );
}

void update_tile_phase()
{
    int dx = dir_x(), dy = dir_y();
    if( dx != 0 || dy != 0 )
    {
        int c = nav_pick( cursor, spots, nspots, dx, dy );
        if( c != cursor ) { move_tile_cursor( c ); sfx( SND_SELECT ); }
    }
    if( !is_reserve( &box[ G.ts_tile ] ) )
    {
        if( hit( in_l ) ) { cur_rot = ( cur_rot + 5 ) % 6; update_tile_preview(); sfx( SND_ROTATE ); }
        if( hit( in_r ) ) { cur_rot = ( cur_rot + 1 ) % 6; update_tile_preview(); sfx( SND_ROTATE ); }
    }
    if( hit( in_b ) ) { undo_turn(); return; }
    if( hit( in_a ) )
    {
        if( !place_tile( &G, cursor, cur_rot ) ) { sfx( SND_ERROR ); return; }
        last_tile = cursor;
        sfx( SND_TILE );
        for( int h = 0; h < HAB_COUNT; h++ )
          if( prev_after[ h ] > prev_before[ h ] && prev_after[ h ] >= 5 ) { sfx( SND_SWELL ); break; }
        camera_fit( cur_board(), cursor );
        live_dirty = true;
        enter_token();
        if( nspots == 0 )
        {
            sb_clear(); sb_add( "No tile has room for this " ); sb_add( animal_lower[ G.ts_token ] ); sb_add( " - release it back to the wild." );
            toast( sb );
        }
    }
}

void update_token_phase()
{
    int dx = dir_x(), dy = dir_y();
    if( ( dx != 0 || dy != 0 ) && nspots > 0 )
    {
        int c = nav_pick( cursor, spots, nspots, dx, dy );
        if( c != cursor ) { cursor = c; camera_follow( c ); sfx( SND_SELECT ); }
    }
    if( hit( in_b ) ) { undo_turn(); return; }
    if( hit( in_x ) || ( hit( in_a ) && nspots == 0 ) )
    {
        int p = G.current;
        discard_token( &G );
        sfx( SND_WIPE );
        after_turn( p );
        return;
    }
    if( hit( in_a ) && cursor != NONE )
    {
        int p = G.current, animal = G.ts_token;
        board_t* b = cur_board();
        bool reserve = is_reserve( &b->t[ b->at[ cursor ] ] );
        int before = total_with_badges( p );
        cards_snapshot( p, gain_before );
        int cell = cursor;
        int r = place_token( &G, cell );
        if( r == 0 ) { sfx( SND_ERROR ); return; }
        finish_human_token( r, cell, animal, before, reserve );
        if( r == 1 ) after_turn( p );
    }
}

void update_chase_phase()
{
    int dx = dir_x(), dy = dir_y();
    if( dx != 0 || dy != 0 ) { int c = nav_pick( cursor, spots, nspots, dx, dy ); if( c != cursor ) { cursor = c; camera_follow( c ); sfx( SND_SELECT ); } }
    int p = G.current;
    if( hit( in_x ) ) { skip_chase( &G ); move_from = NONE; after_turn( p ); return; }
    if( hit( in_b ) )
    {
        if( move_from != NONE ) { move_from = NONE; enter_chase(); sfx( SND_SELECT ); }
        else undo_turn();
        return;
    }
    if( hit( in_a ) )
    {
        if( move_from == NONE ) { move_from = cursor; enter_chase(); sfx( SND_SELECT ); return; }
        board_t* b = cur_board();
        int pred = b->t[ b->at[ G.ts_settled ] ].token;
        int before = total_with_badges( p );
        cards_snapshot( p, gain_before );
        int to = cursor;
        if( !do_chase( &G, move_from, to ) ) { sfx( SND_ERROR ); return; }
        last_token = to;
        sfx( SND_WIPE ); animal_call( pred );
        gain_floater( to, p, before, "chased" );
        move_from = NONE;
        after_turn( p );
    }
}

void update_dialog()
{
    if( dialog == DLG_OVERPOP )
    {
        if( hit( in_a ) ) { do_overpop_wipe( &G ); sfx( SND_WIPE ); toast( "The herd scatters - fresh animals arrive." ); dialog = DLG_NONE; save_game(); }
        else if( hit( in_b ) ) { G.ts_overpop_used = true; dialog = DLG_NONE; sfx( SND_SELECT ); }
        return;
    }
    // badge menu
    int dy = dir_y();
    if( dy != 0 ) { dlg_sel = ( dlg_sel + dy + 3 ) % 3; sfx( SND_SELECT ); }
    if( hit( in_b ) ) { dialog = DLG_NONE; sfx( SND_SELECT ); return; }
    if( hit( in_a ) )
    {
        dialog = DLG_NONE;
        sfx( SND_SELECT );
        if( dlg_sel == 0 ) { mode = MODE_PICK; pick_tile = NONE; }
        else if( dlg_sel == 1 ) { mode = MODE_CULL; cull_mask = 0; market_move( 0 ); }
        else
        {
            mode = MODE_MOVE; move_from = NONE;
            if( view != G.current ) { view = G.current; camera_fit( cur_board(), NONE ); }
            enter_move();
            if( nspots == 0 ) { mode = MODE_NONE; toast( "No animal can move right now." ); }
        }
    }
}

void open_guide() { show_guide = true; guide_p = view; live_dirty = true; sfx( SND_SELECT ); }

void update_pause();

void update_game()
{
    update_live( &G );

    if( show_pause ) { update_pause(); return; }
    if( show_guide )
    {
        if( hit( in_b ) || hit( in_y ) ) { show_guide = false; sfx( SND_SELECT ); }
        int dy = dir_y();
        if( dy != 0 ) { guide_sel = ( guide_sel + dy + GUIDE_ITEMS ) % GUIDE_ITEMS; sfx( SND_SELECT ); }
        if( G.n > 1 )
        {
            if( hit( in_l ) ) { guide_p = ( guide_p + G.n - 1 ) % G.n; sfx( SND_SELECT ); }
            if( hit( in_r ) ) { guide_p = ( guide_p + 1 ) % G.n; sfx( SND_SELECT ); }
        }
        return;
    }
    if( hit( in_start ) ) { show_pause = true; pause_sel = 0; sfx( SND_SELECT ); return; }
    if( hit( in_y ) ) { open_guide(); return; }

    if( gm_state == GM_BOT ) { update_bot(); if( hit( in_l ) ) cycle_view( -1 ); if( hit( in_r ) ) cycle_view( 1 ); return; }
    if( gm_state == GM_WAIT )
    {
        if( gm_timer > 0 ) gm_timer--;
        else if( !banner_busy() ) begin_turn();
        return;
    }
    if( gm_state == GM_OVER )
    {
        if( hit( in_a ) ) { screen = SCR_RESULTS; }
        if( hit( in_l ) ) cycle_view( -1 );
        if( hit( in_r ) ) cycle_view( 1 );
        return;
    }

    // a human's turn
    if( dialog != DLG_NONE ) { update_dialog(); return; }
    if( G.phase == PHASE_CHOOSE ) update_choose();
    else if( G.phase == PHASE_TILE ) update_tile_phase();
    else if( G.phase == PHASE_TOKEN ) update_token_phase();
    else if( G.phase == PHASE_CHASE ) update_chase_phase();
}

// =============================================================================
//   DRAWING
// =============================================================================

void draw_top_bar()
{
    fill_rect( 0, 0, SCREEN_W, BV_Y, make_color_rgba( 20, 12, 6, 235 ) );
    int x = 4;
    int cw = 116;
    if( G.n == 1 ) cw = 170;
    for( int p = 0; p < G.n; p++ )
    {
        bool cur = p == G.current && !G.finished;
        if( p == view && !G.shared ) fill_rect( x, 2, cw - 4, BV_Y - 4, make_color_rgba( 90, 60, 30, 200 ) );
        if( cur ) fill_rect( x, BV_Y - 4, cw - 4, 2, C_GOLD );
        dot( x + 9, 13, 11, player_color[ p ] );
        int nc = C_TEXT;
        if( cur ) nc = C_GOLD;
        text( &font_body, x + 18, 5, name_of( p ), nc );
        text_num_right( &font_body_lg, x + cw - 10, 3, live_total[ p ], C_TEXT );
        x += cw;
    }
    // season of the board on screen
    int p = view;
    int si = current_season_idx( p );
    int hab = G.seasons[ si ];
    sprite( TEX_UI, R_UI_SEASON_0 + season_icon[ hab ], x + 12, 13 );
    sb_clear(); sb_add( season_name[ hab ] );
    text( &font_body, x + 28, 5, sb, hab_color[ hab ] );
    if( G.turns[ p ] < G.turns_per_player )
    {
        int left = SEASON_LEN - ( G.turns[ p ] % SEASON_LEN );
        sb_clear(); sb_num( left ); sb_add( " left" );
        text_right( &font_body, SCREEN_W - 6, 5, sb, C_MUTED );
    }
}

void draw_market()
{
    fill_rect( 0, BV_Y, BV_X, BV_H, make_color_rgba( 34, 21, 11, 240 ) );
    fill_rect( BV_X - 1, BV_Y, 1, BV_H, C_LINE );
    text( &font_body, 8, BV_Y + 3, "Waterhole", C_GOLD );
    int nb = G.badges[ G.current ];
    if( nb > 3 )
    {
        sprite( TEX_UI, R_UI_SHIELD, BV_X - 30, BV_Y + 12 );
        sb_clear(); sb_ch( CH_TIMES ); sb_num( nb );
        text( &font_body, BV_X - 22, BV_Y + 3, sb, C_GOLD );
    }
    else for( int i = 0; i < nb; i++ ) sprite( TEX_UI, R_UI_SHIELD, BV_X - 12 - i * 13, BV_Y + 12 );

    bool mine = gm_state == GM_HUMAN && G.phase == PHASE_CHOOSE && dialog == DLG_NONE && mode != MODE_MOVE;
    int crowd = NONE;
    if( gm_state == GM_HUMAN ) crowd = overpop_animal( &G );

    for( int i = 0; i < MARKET_SIZE; i++ )
    {
        int y = BV_Y + 22 + i * 76;
        bool sel = mine && i == mkt_sel;
        if( sel ) fill_rect( 4, y, BV_X - 8, 72, make_color_rgba( 110, 72, 30, 220 ) );
        if( bot_ti == i || bot_ki == i ) frame_rect( 4, y, BV_X - 8, 72, C_GOLD );
        if( mode == MODE_PICK && pick_tile == i ) frame_rect( 6, y + 2, 64, 68, C_GOLD );

        if( G.market_tile[ i ] != NONE )
        {
            tile_t* t = &box[ G.market_tile[ i ] ];
            int h2 = NO_HABITAT;
            if( t->nhab == 2 ) h2 = t->hab[ 1 ];
            draw_tile( TILE_SIZE_MD, 38, y + 36, t->hab[ 0 ], h2, 0, t->animals, t->nanimals, NO_TOKEN, NO_OWNER );
        }
        int k = G.market_token[ i ];
        if( k != NONE )
        {
            bool culled = mode == MODE_CULL && ( cull_mask & ( 1 << i ) );
            if( culled ) set_multiply_color( make_color_rgba( 255, 120, 100, 140 ) );
            sprite( TEX_UI, R_UI_TOKEN_LION_44 + k, 102, y + 36 );
            set_multiply_color( color_white );
            if( crowd == k ) sprite_tinted( TEX_UI, R_UI_RING, 102, y + 14, C_BAD );
            if( culled ) text_center( &font_title, 102, y + 22, "x", C_BAD );
        }
    }
}

void draw_spot_previews()
{
    if( !opt_hints ) return;
    for( int i = 0; i < nspots; i++ )
    {
        int x, y;
        screen_of( spots[ i ], &x, &y );
        if( !on_screen( x, y ) ) continue;
        sb_clear();
        if( spot_val[ i ] == 0 ) sb_add( "0" );
        else sb_signed( spot_val[ i ] );
        int w = text_width( &font_body, sb ) + 10;
        if( spot_icon[ i ] != NONE ) w += 18;
        int py = y + tile_hex_px[ cam_size ] / 2;
        int bg = make_color_rgba( 40, 24, 10, 220 );
        if( spot_val[ i ] > 0 ) bg = make_color_rgba( 60, 110, 40, 230 );
        if( spots[ i ] == cursor ) bg = make_color_rgba( 200, 140, 40, 240 );
        fill_rect( x - w / 2, py - 2, w, 17, bg );
        text( &font_body, x - w / 2 + 5, py - 1, sb, C_TEXT );
        if( spot_icon[ i ] != NONE ) sprite_scaled( TEX_UI, spot_icon[ i ], x + w / 2 - 10, py + 6, 0.6 );
    }
}

void draw_board_layer()
{
    board_t* b = board_of( &G, view );
    draw_board_tiles( &G, b );
    bool mine = gm_state == GM_HUMAN && view == G.current && dialog == DLG_NONE;
    int pl = pulse( 9 );

    if( last_tile != NONE && b->at[ last_tile ] != NONE ) highlight_cell( last_tile, false, make_color_rgba( 255, 241, 194, 120 ) );
    if( last_token != NONE && b->at[ last_token ] != NONE ) highlight_cell( last_token, false, make_color_rgba( 243, 196, 99, 160 ) );

    if( !mine ) return;

    if( G.phase == PHASE_TILE )
    {
        for( int i = 0; i < nspots; i++ ) highlight_cell( spots[ i ], true, make_color_rgba( 255, 241, 194, 40 ) );
        int x, y;
        screen_of( cursor, &x, &y );
        tile_t* t = &box[ G.ts_tile ];
        int h2 = NO_HABITAT;
        if( t->nhab == 2 ) h2 = t->hab[ 1 ];
        set_multiply_color( make_color_rgba( 255, 255, 255, 215 ) );
        draw_tile( cam_size, x, y, t->hab[ 0 ], h2, cur_rot, t->animals, t->nanimals, NO_TOKEN, NO_OWNER );
        set_multiply_color( color_white );
        draw_hex_highlight( cam_size, x, y, false, make_color_rgba( 243, 196, 99, pl ) );
        return;
    }

    if( G.phase == PHASE_TOKEN || G.phase == PHASE_CHASE || ( G.phase == PHASE_CHOOSE && mode == MODE_MOVE ) )
    {
        for( int i = 0; i < nspots; i++ ) highlight_cell( spots[ i ], true, make_color_rgba( 243, 196, 99, 50 + pl / 5 ) );
        if( move_from != NONE ) highlight_cell( move_from, false, make_color_rgba( 230, 110, 90, 220 ) );
        if( cursor != NONE ) highlight_cell( cursor, false, make_color_rgba( 255, 255, 255, 160 + pl / 3 ) );
        if( G.phase != PHASE_CHASE || move_from != NONE ) draw_spot_previews();
    }
}

// action bar message and button hints
void draw_action_bar()
{
    int y = BV_Y + BV_H;
    fill_rect( 0, y, SCREEN_W, SCREEN_H - y, make_color_rgba( 20, 12, 6, 245 ) );
    fill_rect( 0, y, SCREEN_W, 1, C_LINE );
    int ty = y + 6;
    int p = G.current;
    int hx = SCREEN_W - 8;

    // hints are laid out right to left
    ARR( int, hl, 4 );
    ARR( int*, ht, 4 );
    int nh = 0;

    sb_clear();
    if( gm_state == GM_OVER )
    {
        sb_add( "The safari is over" );
        hl[ 0 ] = 'A'; ht[ 0 ] = "Results"; nh = 1;
    }
    else if( gm_state == GM_BOT || ( gm_state == GM_WAIT && G.bots[ p ] ) )
    {
        sb_add( name_of( p ) ); sb_add( " is tracking..." );
        sb_add( "  (Bot, " ); sb_add( level_name[ G.levels[ p ] ] ); sb_add( ")" );
        hl[ 0 ] = 'Y'; ht[ 0 ] = "Guide"; nh = 1;
    }
    else if( gm_state == GM_WAIT ) { sb_add( "..." ); }
    else if( dialog == DLG_BADGE ) { sb_add( "Ranger badges: " ); sb_num( G.badges[ p ] ); hl[ 0 ] = 'B'; ht[ 0 ] = "Cancel"; hl[ 1 ] = 'A'; ht[ 1 ] = "Choose"; nh = 2; }
    else if( dialog != DLG_NONE ) { sb_add( "" ); }
    else if( G.phase == PHASE_CHOOSE )
    {
        if( mode == MODE_PICK )
        {
            if( pick_tile == NONE ) sb_add( "Free pick: choose any tile" );
            else sb_add( "Free pick: now choose any animal" );
            hl[ 0 ] = 'B'; ht[ 0 ] = "Back"; hl[ 1 ] = 'A'; ht[ 1 ] = "Choose"; nh = 2;
        }
        else if( mode == MODE_CULL )
        {
            sb_add( "Mark the animals to replace" );
            hl[ 0 ] = 'B'; ht[ 0 ] = "Cancel"; hl[ 1 ] = 'X'; ht[ 1 ] = "Replace"; hl[ 2 ] = 'A'; ht[ 2 ] = "Mark"; nh = 3;
        }
        else if( mode == MODE_MOVE )
        {
            if( move_from == NONE ) sb_add( "Choose an animal to move" );
            else sb_add( "Choose its new tile" );
            hl[ 0 ] = 'B'; ht[ 0 ] = "Back"; hl[ 1 ] = 'A'; ht[ 1 ] = "Choose"; nh = 2;
        }
        else
        {
            sb_add( "Turn " ); sb_num( G.turns[ p ] + 1 ); sb_add( "/" ); sb_num( G.turns_per_player ); sb_add( ": take a tile + animal" );
            hl[ 0 ] = 'Y'; ht[ 0 ] = "Guide"; hl[ 1 ] = 'X'; ht[ 1 ] = "Badge"; hl[ 2 ] = 'A'; ht[ 2 ] = "Take"; nh = 3;
            if( !G.shared && G.n > 1 ) { hl[ 3 ] = 'R'; ht[ 3 ] = "Boards"; nh = 4; }
        }
    }
    else if( G.phase == PHASE_TILE )
    {
        tile_t* t = &box[ G.ts_tile ];
        for( int k = 0; k < t->nhab; k++ )
        {
            int h = t->hab[ k ];
            if( k > 0 ) sb_add( "   " );
            sb_add( hab_name[ h ] ); sb_ch( ' ' ); sb_num( prev_before[ h ] ); sb_add( " > " ); sb_num( prev_after[ h ] );
        }
        hl[ 0 ] = 'B'; ht[ 0 ] = "Undo"; hl[ 1 ] = 'A'; ht[ 1 ] = "Place"; nh = 2;
        if( !is_reserve( t ) ) { hl[ 2 ] = 'R'; ht[ 2 ] = "Rotate"; nh = 3; }
    }
    else if( G.phase == PHASE_TOKEN )
    {
        int a = G.ts_token;
        if( a == NONE ) sb_add( "No animal this time" );
        else if( nspots > 0 ) { sb_add( "Settle the " ); sb_add( animal_lower[ a ] ); sb_add( " on a glowing tile" ); }
        else { sb_add( "No home for the " ); sb_add( animal_lower[ a ] ); }
        hl[ 0 ] = 'B'; ht[ 0 ] = "Undo"; hl[ 1 ] = 'X'; ht[ 1 ] = "Release"; nh = 2;
        if( nspots > 0 ) { hl[ 2 ] = 'A'; ht[ 2 ] = "Settle"; nh = 3; }
    }
    else if( G.phase == PHASE_CHASE )
    {
        if( move_from == NONE ) sb_add( "Predator's Chase: pick a rival animal" );
        else sb_add( "Chase it to a glowing tile" );
        hl[ 0 ] = 'B'; ht[ 0 ] = "Back"; hl[ 1 ] = 'X'; ht[ 1 ] = "Skip"; hl[ 2 ] = 'A'; ht[ 2 ] = "Chase"; nh = 3;
    }

    // the hand: drawn tile + animal
    int mx = 8;
    if( gm_state == GM_HUMAN && ( G.phase == PHASE_TILE || G.phase == PHASE_TOKEN ) && G.ts_token != NONE )
    {
        sprite( TEX_UI, R_UI_ICON_LION_24 + G.ts_token, 20, y + 14 );
        mx = 36;
    }

    for( int i = 0; i < nh; i++ ) hx -= hint_width( hl[ i ], ht[ i ] );
    text( &font_body_lg, mx, ty - 2, sb, C_TEXT );
    for( int i = nh - 1; i >= 0; i-- ) hx = hint( hx, ty - 1, hl[ i ], ht[ i ], C_MUTED );
}

void draw_dialog()
{
    if( dialog == DLG_NONE || gm_state != GM_HUMAN ) return;
    int w = 400, h = 120;
    int x = BV_X + ( BV_W - w ) / 2, y = 110;
    if( dialog == DLG_OVERPOP )
    {
        panel( x, y, w, h );
        int a = overpop_animal( &G );
        sb_clear(); sb_add( "Three " ); if( a != NONE ) sb_add( animal_plural[ a ] ); sb_add( " crowd the waterhole." );
        text_center( &font_body_lg, x + w / 2, y + 16, sb, C_TEXT );
        text_center( &font_body, x + w / 2, y + 42, "Shoo them away for free? (once per turn)", C_MUTED );
        int hx = x + w / 2 - 110;
        hx = hint( hx, y + 80, 'A', "Replace them", C_TEXT );
        hint( hx + 10, y + 80, 'B', "Keep", C_TEXT );
        return;
    }
    h = 150;
    panel( x, y, w, h );
    text( &font_title, x + 16, y + 6, "Spend a Ranger badge", C_GOLD );
    ARR( int*, opt, 3 );
    opt[ 0 ] = "Free pick: any tile with any animal";
    opt[ 1 ] = "Replace animals at the waterhole";
    opt[ 2 ] = "Move an animal to another tile";
    for( int i = 0; i < 3; i++ )
    {
        int oy = y + 42 + i * 30;
        if( i == dlg_sel ) fill_rect( x + 10, oy - 2, w - 20, 26, make_color_rgba( 120, 80, 30, 230 ) );
        text( &font_body_lg, x + 22, oy, opt[ i ], C_TEXT );
    }
}

// =============================================================================
//   FIELD GUIDE (scores, cards, corridors, Sightings, Seasons)
// =============================================================================

void guide_footer()
{
    int hx = 14;
    hx = hint( hx, 338, 'B', "Close", C_MUTED );
    text( &font_body, hx, 339, "D-pad: choose a topic", C_MUTED );
    hx += text_width( &font_body, "D-pad: choose a topic" ) + 14;
    if( G.n > 1 ) hint( hx, 338, 'R', "Next ranger", C_MUTED );
}

// left: topics with their points; right: everything about the selected topic

void draw_guide()
{
    int p = guide_p;
    board_t* b = board_of( &G, p );
    update_live( &G );
    clear_screen( make_color_rgb( 22, 13, 6 ) );
    
    // header
    dot( 18, 18, 14, player_color[ p ] );
    text( &font_title, 30, 3, name_of( p ), C_GOLD );
    sb_clear(); sb_add( "Cards " ); sb_num( live_cards[ p ] ); sb_add( "  Corridors " ); sb_num( live_habs[ p ] );
    sb_add( "  Seasons " ); sb_num( live_seasons[ p ] ); sb_add( "  Sightings " ); sb_num( live_sights[ p ] ); sb_add( "  Badges " ); sb_num( G.badges[ p ] );
    text( &font_body, 200, 10, sb, C_MUTED );
    text_num_right( &font_title, SCREEN_W - 14, 3, live_total[ p ], C_GOLD );
    fill_rect( 10, 34, SCREEN_W - 20, 1, C_LINE );
    
    if( G.shared ) score_shared_all( b, G.cards, G.n ); else score_board( b, G.cards );
    int si = current_season_idx( p );
    int shab = G.seasons[ si ];
    int season_now = season_value( b, shab, owner_filter( p ) );
    
    // ---- topic list
    for( int i = 0; i < GUIDE_ITEMS; i++ )
    {
        int y = 40 + i * 29;
        if( i == guide_sel ) fill_rect( 8, y, 290, 28, make_color_rgba( 120, 80, 30, 230 ) );
        int ty = y + 4;
        sb_clear();
        if( i < 5 )
        {
            int pts = sc_animal[ i ];
            if( G.shared ) pts = sh_animal[ p * ANIMAL_COUNT + i ];
            sprite( TEX_UI, R_UI_ICON_LION_24 + i, 24, y + 14 );
            text( &font_body_lg, 42, ty, card_name[ i * 3 + G.cards[ i ] ], C_TEXT );
            sb_num( pts );
        }
        else if( i == 5 )
        {
            for( int h = 0; h < HAB_COUNT; h++ ) dot( 15 + ( h % 3 ) * 7, y + 9 + ( h / 3 ) * 9, 8, hab_color[ h ] );
            text( &font_body_lg, 42, ty, "Habitat corridors", C_TEXT );
            int sum = sc_hab_total;
            if( G.shared ) sum = sh_hab_total[ p ];
            sb_num( sum );
        }
        else if( i < 9 )
        {
            int s = i - 6, key = G.sightings[ s ];
            sprite( TEX_UI, R_UI_BINO, 24, y + 14 );
            text( &font_body_lg, 42, ty, sight_name[ key ], C_TEXT );
            if( !sight_open( s, p ) ) sb_add( "Spotted" );
            else { sb_num( bv_min( sight_need[ key ], sight_progress( b, key ) ) ); sb_ch( '/' ); sb_num( sight_need[ key ] ); }
        }
        else
        {
            sprite( TEX_UI, R_UI_SEASON_0 + season_icon[ shab ], 24, y + 14 );
            text( &font_body_lg, 42, ty, season_name[ shab ], C_TEXT );
            sb_num( season_now );
        }
        text_right( &font_body_lg, 290, ty, sb, C_GOLD );
    }
    
    // ---- detail panel
    int x = 316, w = 306, y = 44;
    panel( 306, 40, 324, 288 );
    
    if( guide_sel < 5 )
    {
        int a = guide_sel, v = G.cards[ a ];
        int pts = sc_animal[ a ];
        if( G.shared ) pts = sh_animal[ p * ANIMAL_COUNT + a ];
        sprite( TEX_UI, R_UI_TOKEN_LION_44 + a, x + 22, y + 24 );
        text( &font_title, x + 52, y + 2, card_name[ a * 3 + v ], C_GOLD );
        sb_clear(); sb_add( animal_name[ a ] ); sb_add( " card " ); sb_ch( 'A' + v ); sb_add( ": " ); sb_add( card_short[ a * 3 + v ] );
        text( &font_body, x + 52, y + 28, sb, C_MUTED );
        int yy = wrapped( &font_body_lg, x, y + 56, w, card_text[ a * 3 + v ], C_TEXT, true );
        if( G.shared && ( a != ANIMAL_RHINO || v != CARD_A ) && ( a != ANIMAL_ELEPHANT || v != CARD_B ) )
          yy = wrapped( &font_body, x, yy + 4, w, "Shared reserve: each scoring group pays its herd leader in full; other contributors get half.", C_MUTED, true );
        sb_clear(); sb_add( "Scoring now: " ); sb_num( pts ); sb_add( " points" );
        text( &font_body_lg, x, yy + 8, sb, C_GOLD );
        sb_clear(); sb_add( "Field note: " ); sb_add( animal_fact[ a ] );
        wrapped( &font_body, x, yy + 36, w, sb, C_MUTED, true );
    }
    else if( guide_sel == 5 )
    {
        text( &font_title, x, y + 2, "Habitat corridors", C_GOLD );
        for( int h = 0; h < HAB_COUNT; h++ )
        {
            int ry = y + 34 + h * 19;
            dot( x + 6, ry + 8, 11, hab_color[ h ] );
            text( &font_body_lg, x + 18, ry, hab_name[ h ], C_TEXT );
            int size = sc_hab[ h ];
            if( G.shared ) size = sh_hab[ p * HAB_COUNT + h ];
            sb_clear(); sb_num( size );
            if( G.shared ) { sb_add( " of " ); sb_num( sh_cor_size[ h ] ); }
            if( size == 1 ) sb_add( " tile" ); else sb_add( " tiles" );
            text_right( &font_body_lg, x + w, ry, sb, C_TEXT );
        }
        sb_clear();
        if( G.shared ) sb_add( "Each habitat's largest corridor on the shared board pays 1 point per tile you laid in it. Tiles connect when the touching edges share a habitat." );
        else sb_add( "For each habitat, your largest group of connected tiles scores 1 point per tile. Tiles connect when the touching edges share a habitat." );
        int yy = wrapped( &font_body, x, y + 134, w, sb, C_TEXT, true );
        sb_clear(); sb_add( "End bonus: " );
        if( G.n == 1 ) sb_add( "+2 for every corridor of 6 or more tiles." );
        else if( G.n == 2 ) sb_add( "the largest corridor of each habitat earns +3 (a tie +2 each)." );
        else sb_add( "+4 for the largest corridor of each habitat, +2 for the second (a tie for largest +3 each)." );
        if( G.shared ) sb_add( " The bonus goes to whoever laid the most tiles in it." );
        wrapped( &font_body, x, yy + 6, w, sb, C_GOLD, true );
    }
    else if( guide_sel < 9 )
    {
        int s = guide_sel - 6, key = G.sightings[ s ];
        int prog = bv_min( sight_need[ key ], sight_progress( b, key ) );
        bool done = !sight_open( s, p );
        text( &font_title, x, y + 2, sight_name[ key ], C_GOLD );
        int yy = wrapped( &font_body_lg, x, y + 34, w, sight_text[ key ], C_TEXT, true );
        fill_rect( x, yy + 8, w, 8, make_color_rgba( 255, 255, 255, 40 ) );
        int bw = w * prog / sight_need[ key ];
        if( done ) bw = w;
        fill_rect( x, yy + 8, bw, 8, C_GOLD );
        sb_clear();
        if( done ) sb_add( "Spotted!" ); else { sb_add( "Progress " ); sb_num( prog ); sb_add( " of " ); sb_num( sight_need[ key ] ); }
        text( &font_body_lg, x, yy + 22, sb, C_TEXT );
        sb_clear();
        if( G.shared ) sb_add( "Shared reserve: the first ranger to complete it scores +7, then it closes." );
        else if( G.n == 1 ) sb_add( "Solo: +6 if you complete it by turn 14, +3 after that." );
        else sb_add( "The first ranger to complete it scores +6 (and anyone else who does in the same round); later rangers +3." );
        yy = wrapped( &font_body, x, yy + 52, w, sb, C_GOLD, true );
        if( G.claim_n[ s ] > 0 )
        {
            text( &font_body, x, yy + 6, "Spotted by:", C_MUTED );
            for( int j = 0; j < G.claim_n[ s ]; j++ )
            {
                int cp = G.claim_p[ s * MAX_PLAYERS + j ];
                dot( x + 6, yy + 34 + j * 18, 10, player_color[ cp ] );
                sb_clear(); sb_add( name_of( cp ) ); sb_add( " - turn " ); sb_num( G.claim_turn[ s * MAX_PLAYERS + j ] );
                text( &font_body, x + 16, yy + 26 + j * 18, sb, C_TEXT );
            }
        }
    }
    else
    {
        text( &font_title, x, y + 2, season_name[ shab ], C_GOLD );
        sb_clear(); sb_add( "Season " ); sb_num( si + 1 ); sb_add( " of 4 " ); sb_ch( CH_MIDDOT ); sb_ch( ' ' ); sb_add( hab_name[ shab ] ); sb_add( ". " ); sb_add( season_blurb[ shab ] );
        int yy = wrapped( &font_body, x, y + 32, w, sb, C_MUTED, true );
        sb_clear(); sb_add( "When this season ends you score 1 point per " );
        if( G.shared ) sb_add( "animal of yours" ); else sb_add( "animal" );
        sb_add( " standing in " ); if( G.shared ) sb_add( "the" ); else sb_add( "your" );
        sb_add( " largest " ); sb_add( hab_name[ shab ] ); sb_add( " corridor." );
        yy = wrapped( &font_body_lg, x, yy + 6, w, sb, C_TEXT, true );
        sb_clear();
        if( G.turns[ p ] >= G.turns_per_player ) sb_add( "All seasons are complete." );
        else
        {
            int left = SEASON_LEN - ( G.turns[ p ] % SEASON_LEN );
            sb_add( "Ends in " ); sb_num( left ); if( left == 1 ) sb_add( " turn" ); else sb_add( " turns" );
            sb_add( ". Worth " ); sb_num( season_now ); sb_add( " now." );
        }
        yy = wrapped( &font_body_lg, x, yy + 6, w, sb, C_GOLD, true );
        for( int j = 0; j < SEASONS_PER_GAME; j++ )
        {
            int ry = yy + 8 + j * 22;
            int h = G.seasons[ j ];
            int col = C_MUTED;
            if( j == si ) col = C_TEXT;
            sprite( TEX_UI, R_UI_SEASON_0 + season_icon[ h ], x + 10, ry + 9 );
            sb_clear(); sb_add( season_name[ h ] ); sb_add( " - " ); sb_add( hab_name[ h ] );
            text( &font_body, x + 26, ry, sb, col );
            sb_clear();
            if( G.turns[ p ] >= ( j + 1 ) * SEASON_LEN ) { sb_ch( '+' ); sb_num( G.season_pts[ p * SEASONS_PER_GAME + j ] ); }
            else if( j == si ) sb_add( "now" );
            text_right( &font_body, x + w, ry, sb, C_GOLD );
        }
    }
    
    guide_footer();
}

// =============================================================================
//   PAUSE MENU
// =============================================================================

#define PAUSE_ITEMS 7

void update_pause()
{
    int dy = dir_y();
    if( dy != 0 ) { pause_sel = ( pause_sel + dy + PAUSE_ITEMS ) % PAUSE_ITEMS; sfx( SND_SELECT ); }
    if( hit( in_b ) || hit( in_start ) ) { show_pause = false; sfx( SND_SELECT ); return; }
    if( !hit( in_a ) && dir_x() == 0 ) return;
    bool toggle = hit( in_a ) || dir_x() != 0;
    sfx( SND_SELECT );
    if( pause_sel == 0 && hit( in_a ) ) show_pause = false;
    else if( pause_sel == 1 && hit( in_a ) ) { show_pause = false; open_guide(); }
    else if( pause_sel == 2 && hit( in_a ) ) { show_pause = false; rules_return = SCR_GAME; screen = SCR_RULES; }
    else if( pause_sel == 3 && toggle ) { sound_on = !sound_on; set_ambience( true ); write_header(); }
    else if( pause_sel == 4 && toggle ) { opt_hints = !opt_hints; write_header(); }
    else if( pause_sel == 5 && toggle ) { opt_fast = !opt_fast; write_header(); }
    else if( pause_sel == 6 && hit( in_a ) ) { show_pause = false; save_game(); screen = SCR_TITLE; }
}

void draw_pause()
{
    int w = 320, h = 250, x = ( SCREEN_W - w ) / 2, y = 54;
    fill_rect( 0, 0, SCREEN_W, SCREEN_H, C_SHADE );
    panel( x, y, w, h );
    text_center( &font_title, SCREEN_W / 2, y + 6, "Camp", C_GOLD );
    ARR( int*, items, PAUSE_ITEMS );
    items[ 0 ] = "Back to the bush";
    items[ 1 ] = "Field Guide";
    items[ 2 ] = "How to play";
    items[ 3 ] = "Sound";
    items[ 4 ] = "Point previews";
    items[ 5 ] = "Fast bots";
    items[ 6 ] = "Save & return to title";
    for( int i = 0; i < PAUSE_ITEMS; i++ )
    {
        int iy = y + 44 + i * 28;
        if( i == pause_sel ) fill_rect( x + 10, iy - 3, w - 20, 26, make_color_rgba( 120, 80, 30, 230 ) );
        text( &font_body_lg, x + 24, iy, items[ i ], C_TEXT );
        int on = -1;
        if( i == 3 ) on = sound_on;
        if( i == 4 ) on = opt_hints;
        if( i == 5 ) on = opt_fast;
        if( on == 1 ) text_right( &font_body_lg, x + w - 24, iy, "On", C_GOOD );
        if( on == 0 ) text_right( &font_body_lg, x + w - 24, iy, "Off", C_MUTED );
    }
}

void draw_game()
{
    clear_screen( C_BG );
    sprite( TEX_LANDSCAPE, R_LANDSCAPE_MAIN, 0, SCREEN_H - 214 );
    update_live( &G );
    draw_board_layer();
    draw_floaters();
    draw_market();
    draw_top_bar();
    draw_action_bar();
    draw_toasts( BV_X + BV_W / 2, BV_Y + 6 );
    draw_banner( BV_X + BV_W / 2, BV_Y + BV_H / 2 );
    draw_dialog();
    if( show_guide ) draw_guide();
    if( show_pause ) draw_pause();
}

#endif

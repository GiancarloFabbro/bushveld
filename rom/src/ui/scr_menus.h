// Title, setup, results and How-to-play screens.
#ifndef UI_SCR_MENUS_H
#define UI_SCR_MENUS_H

int menu_sel;

int new_seed()
{
    return ( frame * 7919 + get_time() * 31 + get_date() * 17 ) & 0x7FFFFFF;
}

void reserve_name( int seed, int i )
{
    sb_add( res_a[ ( seed + i * 7 ) % 15 ] );
    sb_ch( ' ' );
    sb_add( res_b[ ( seed / 7 + i * 3 ) % 10 ] );
    sb_add( " Reserve" );
}

void draw_backdrop()
{
    clear_screen( C_BG );
    sprite( TEX_LANDSCAPE, R_LANDSCAPE_MAIN, 0, SCREEN_H - 214 );
}

int solo_rank( int score )
{
    int r = 0;
    for( int i = 0; i < 6; i++ ) if( score >= rank_min[ i ] ) r = i;
    return r;
}

// =============================================================================
//   TITLE
// =============================================================================

#define TITLE_CONTINUE 0
#define TITLE_NEW      1
#define TITLE_QUICK    2
#define TITLE_RULES    3

ARR( int, title_items, 4 );
int title_n;

void update_title()
{
    title_n = 0;
    if( has_saved_game ) { title_items[ title_n ] = TITLE_CONTINUE; title_n++; }
    title_items[ title_n ] = TITLE_NEW; title_n++;
    title_items[ title_n ] = TITLE_QUICK; title_n++;
    title_items[ title_n ] = TITLE_RULES; title_n++;
    if( menu_sel >= title_n ) menu_sel = 0;

    int dy = dir_y();
    if( dy != 0 ) { menu_sel = ( menu_sel + dy + title_n ) % title_n; sfx( SND_SELECT ); }
    if( !hit( in_a ) && !hit( in_start ) ) return;
    sfx( SND_SELECT );
    int item = title_items[ menu_sel ];
    if( item == TITLE_CONTINUE ) resume_game();
    else if( item == TITLE_NEW ) { menu_sel = 0; screen = SCR_SETUP; }
    else if( item == TITLE_QUICK )
    {
        int seed = new_seed();
        su_n = 1; su_type[ 0 ] = 0; su_shared = false;
        int rs = seed + 1;
        for( int a = 0; a < ANIMAL_COUNT; a++ ) su_cards[ a ] = rng_below( &rs, 3 );
        start_new_game( seed );
    }
    else { rules_return = SCR_TITLE; screen = SCR_RULES; }
}

void draw_title()
{
    draw_backdrop();
    // a few tiles for decoration
    ARR( int, a, 3 );
    a[ 0 ] = ANIMAL_ELEPHANT; a[ 1 ] = ANIMAL_BUFFALO;
    draw_tile( TILE_SIZE_LG, 92, 110, HAB_WETLAND, HAB_SAVANNA, 1, a, 2, NO_TOKEN, NO_OWNER );
    draw_tile( TILE_SIZE_LG, 548, 120, HAB_FOREST, NO_HABITAT, 0, a, 1, ANIMAL_LEOPARD, NO_OWNER );
    draw_tile( TILE_SIZE_MD, 130, 190, HAB_KAROO, HAB_FYNBOS, 4, a, 1, ANIMAL_RHINO, NO_OWNER );
    draw_tile( TILE_SIZE_MD, 508, 200, HAB_SAVANNA, NO_HABITAT, 0, a, 1, ANIMAL_LION, NO_OWNER );

    set_multiply_color( make_color_rgba( 0, 0, 0, 160 ) );
    draw_text_centered( &font_logo, SCREEN_W / 2 + 3, 33, "Bushveld" );
    set_multiply_color( C_GOLD );
    draw_text_centered( &font_logo, SCREEN_W / 2, 30, "Bushveld" );
    set_multiply_color( color_white );
    text_center( &font_body_lg, SCREEN_W / 2, 92, "A South African safari of tiles", C_TEXT );

    for( int i = 0; i < title_n; i++ )
    {
        int y = 140 + i * 34;
        int* label = "How to play";
        int item = title_items[ i ];
        if( item == TITLE_CONTINUE ) label = "Continue safari";
        if( item == TITLE_NEW ) label = "New safari";
        if( item == TITLE_QUICK ) label = "Quick solo game";
        int w = 230;
        if( i == menu_sel ) { fill_rect( SCREEN_W / 2 - w / 2, y - 4, w, 30, make_color_rgba( 200, 130, 40, 235 ) ); text_center( &font_body_lg, SCREEN_W / 2, y, label, make_color_rgb( 42, 20, 6 ) ); }
        else { fill_rect( SCREEN_W / 2 - w / 2, y - 4, w, 30, make_color_rgba( 50, 32, 16, 200 ) ); text_center( &font_body_lg, SCREEN_W / 2, y, label, C_TEXT ); }
    }

    if( best_score > 0 )
    {
        sb_clear(); sb_add( "Best solo score: " ); sb_num( best_score ); sb_add( " - " ); sb_add( rank_title[ solo_rank( best_score ) ] );
        text_center( &font_body, SCREEN_W / 2, 290, sb, C_MUTED );
    }
    if( !card_ok ) text_center( &font_body, SCREEN_W / 2, 310, "No memory card: games and scores won't be saved", C_BAD );
    hint( SCREEN_W / 2 - 40, 336, 'A', "Select", C_MUTED );
}

// =============================================================================
//   SETUP
// =============================================================================

#define SR_COUNT   0
#define SR_PLAYER  1
#define SR_MODE    2
#define SR_CARD    3
#define SR_RANDOM  4
#define SR_START   5

ARR( int, sr_kind, 16 );
ARR( int, sr_arg, 16 );
int sr_n;

void build_setup_rows()
{
    sr_n = 0;
    sr_kind[ sr_n ] = SR_COUNT; sr_n++;
    for( int i = 0; i < su_n; i++ ) { sr_kind[ sr_n ] = SR_PLAYER; sr_arg[ sr_n ] = i; sr_n++; }
    sr_kind[ sr_n ] = SR_MODE; sr_n++;
    for( int a = 0; a < ANIMAL_COUNT; a++ ) { sr_kind[ sr_n ] = SR_CARD; sr_arg[ sr_n ] = a; sr_n++; }
    sr_kind[ sr_n ] = SR_RANDOM; sr_n++;
    sr_kind[ sr_n ] = SR_START; sr_n++;
}

void update_setup()
{
    build_setup_rows();
    if( menu_sel >= sr_n ) menu_sel = sr_n - 1;
    int dy = dir_y();
    if( dy != 0 ) { menu_sel = ( menu_sel + dy + sr_n ) % sr_n; sfx( SND_SELECT ); }
    if( hit( in_b ) ) { menu_sel = 0; screen = SCR_TITLE; sfx( SND_SELECT ); return; }

    int kind = sr_kind[ menu_sel ], arg = sr_arg[ menu_sel ];
    int dx = dir_x();
    if( hit( in_a ) && kind != SR_RANDOM && kind != SR_START ) dx = 1;

    if( dx != 0 )
    {
        if( kind == SR_COUNT )
        {
            su_n = ( su_n - 1 + dx + 4 ) % 4 + 1;
            if( su_n == 1 ) { su_shared = false; su_type[ 0 ] = 0; }
            sfx( SND_SELECT );
        }
        else if( kind == SR_PLAYER ) { su_type[ arg ] = ( su_type[ arg ] + dx + 4 ) % 4; sfx( SND_SELECT ); }
        else if( kind == SR_MODE ) { if( su_n > 1 ) { su_shared = !su_shared; sfx( SND_SELECT ); } else sfx( SND_ERROR ); }
        else if( kind == SR_CARD ) { su_cards[ arg ] = ( su_cards[ arg ] + dx + 3 ) % 3; sfx( SND_SELECT ); }
    }

    if( hit( in_a ) && kind == SR_RANDOM )
    {
        int rs = new_seed();
        for( int a = 0; a < ANIMAL_COUNT; a++ ) su_cards[ a ] = rng_below( &rs, 3 );
        sfx( SND_ROTATE );
    }
    if( ( hit( in_a ) && kind == SR_START ) || hit( in_start ) )
    {
        write_header();
        start_new_game( new_seed() );
    }
}

void draw_setup()
{
    draw_backdrop();
    fill_rect( 0, 0, SCREEN_W, SCREEN_H, make_color_rgba( 20, 12, 6, 170 ) );
    text( &font_title, 20, 6, "New safari", C_GOLD );
    build_setup_rows();

    for( int i = 0; i < sr_n; i++ )
    {
        int y = 44 + i * 21;
        int kind = sr_kind[ i ], arg = sr_arg[ i ];
        if( kind == SR_RANDOM || kind == SR_START ) y += 6;
        bool sel = i == menu_sel;
        if( sel ) fill_rect( 14, y - 2, 340, 21, make_color_rgba( 120, 80, 30, 230 ) );
        int vc = C_GOLD;
        sb_clear();

        if( kind == SR_COUNT ) { text( &font_body_lg, 24, y, "Rangers", C_TEXT ); sb_num( su_n ); }
        else if( kind == SR_PLAYER )
        {
            dot( 30, y + 9, 10, player_color[ arg ] );
            sb_add( "Ranger " ); sb_num( arg + 1 );
            text( &font_body_lg, 42, y, sb, C_TEXT );
            sb_clear();
            if( su_type[ arg ] == 0 ) sb_add( "Human" );
            else { sb_add( "Bot - " ); sb_add( level_name[ su_type[ arg ] - 1 ] ); }
        }
        else if( kind == SR_MODE )
        {
            text( &font_body_lg, 24, y, "Reserve", C_TEXT );
            if( su_shared ) sb_add( "Shared" ); else sb_add( "Own reserves" );
            if( su_n == 1 ) vc = C_MUTED;
        }
        else if( kind == SR_CARD )
        {
            sprite( TEX_UI, R_UI_ICON_LION_16 + arg, 32, y + 9 );
            text( &font_body_lg, 46, y, animal_name[ arg ], C_TEXT );
            sb_ch( 'A' + su_cards[ arg ] ); sb_add( ": " ); sb_add( card_name[ arg * 3 + su_cards[ arg ] ] );
        }
        else if( kind == SR_RANDOM ) { text( &font_body_lg, 24, y, "Shuffle the cards", C_TEXT ); }
        else { text( &font_body_lg, 24, y, "Start the safari", C_GOLD ); }

        if( sb_len > 0 )
        {
            if( sel && kind != SR_RANDOM && kind != SR_START ) { text_right( &font_body_lg, 344, y, sb, vc ); text( &font_body, 350 - text_width( &font_body_lg, sb ) - 30, y + 1, "<", C_MUTED ); text( &font_body, 348, y + 1, ">", C_MUTED ); }
            else text_right( &font_body_lg, 344, y, sb, vc );
        }
    }

    // explanation of the selected row
    int x = 372, y = 44, w = 250;
    panel( x - 8, y - 6, w + 16, 270 );
    int kind = sr_kind[ menu_sel ], arg = sr_arg[ menu_sel ];
    if( kind == SR_CARD )
    {
        int v = su_cards[ arg ];
        sprite( TEX_UI, R_UI_TOKEN_LION_44 + arg, x + 22, y + 24 );
        text( &font_title, x + 52, y + 6, card_name[ arg * 3 + v ], C_GOLD );
        sb_clear(); sb_add( animal_name[ arg ] ); sb_add( " card " ); sb_ch( 'A' + v );
        text( &font_body, x + 52, y + 32, sb, C_MUTED );
        wrapped( &font_body_lg, x, y + 56, w, card_text[ arg * 3 + v ], C_TEXT, true );
    }
    else if( kind == SR_MODE )
    {
        sprite( TEX_UI, R_UI_MODE_OWN, x + 20, y + 20 );
        sprite( TEX_UI, R_UI_MODE_SHARED, x + 60, y + 20 );
        int yy = wrapped( &font_body, x, y + 48, w, "Own reserves: each ranger builds a private reserve. The classic race.", C_TEXT, true );
        wrapped( &font_body, x, yy + 8, w, "Shared reserve: everyone builds one reserve together. Herds are shared, predators chase, and badges can move rivals' animals. Needs 2+ rangers.", C_TEXT, true );
    }
    else if( kind == SR_PLAYER || kind == SR_COUNT )
    {
        wrapped( &font_body_lg, x, y, w, "Up to 4 rangers: humans take turns with one controller; bots play themselves.", C_TEXT, true );
        wrapped( &font_body, x, y + 70, w, "Easy bots play loosely, Normal bots plan a move ahead, Hard bots also spend Ranger badges on free picks.", C_MUTED, true );
    }
    else
    {
        wrapped( &font_body_lg, x, y, w, "20 turns each. Build habitat corridors, settle the Big Five, race for Sightings and score the Seasons.", C_TEXT, true );
    }

    int hx = 20;
    hx = hint( hx, 336, 'A', "Change / start", C_MUTED );
    hx = hint( hx, 336, 'B', "Back", C_MUTED );
    hint( hx, 336, 'S', "Start", C_MUTED );
}

// =============================================================================
//   RESULTS
// =============================================================================

bool results_ready;
int res_winner_mask;
int res_best;
bool res_new_best;
int res_timer;

void prepare_results()
{
    final_scores( &G );
    res_best = -1;
    for( int p = 0; p < G.n; p++ ) res_best = bv_max( res_best, fs_grand[ p ] );
    // ties go to the most Ranger badges
    int mb = -1;
    for( int p = 0; p < G.n; p++ ) if( fs_grand[ p ] == res_best ) mb = bv_max( mb, G.badges[ p ] );
    res_winner_mask = 0;
    for( int p = 0; p < G.n; p++ ) if( fs_grand[ p ] == res_best && G.badges[ p ] == mb ) res_winner_mask = res_winner_mask | ( 1 << p );
    res_new_best = false;
    if( G.n == 1 && res_best > best_score ) { best_score = res_best; best_rank = solo_rank( res_best ); res_new_best = true; }
    has_saved_game = false;
    write_header();
    sfx( SND_END );
    res_timer = 0;
    results_ready = true;
}

void update_results()
{
    if( !results_ready ) prepare_results();
    res_timer++;
    if( res_timer == 100 ) sfx( SND_STAMP );
    if( hit( in_a ) ) { results_ready = false; start_new_game( new_seed() ); }
    else if( hit( in_x ) ) { results_ready = false; menu_sel = 0; screen = SCR_SETUP; }
    else if( hit( in_b ) ) { screen = SCR_GAME; }
}

void draw_results()
{
    draw_backdrop();
    fill_rect( 0, 0, SCREEN_W, SCREEN_H, make_color_rgba( 20, 12, 6, 200 ) );
    int shown = bv_min( res_best, res_best * res_timer / 90 );

    // the permit
    panel( 16, 12, 250, 150 );
    sb_clear();
    if( G.n == 1 ) { text( &font_body, 28, 18, "Conservation Permit", C_MUTED ); reserve_name( G.seed, 0 ); }
    else
    {
        text( &font_body, 28, 18, "Champion of the safari", C_MUTED );
        bool first = true;
        for( int p = 0; p < G.n; p++ ) if( res_winner_mask & ( 1 << p ) ) { if( !first ) sb_add( " & " ); sb_add( name_of( p ) ); first = false; }
    }
    wrapped( &font_body_lg, 28, 36, 230, sb, C_TEXT, true );
    text_num( &font_logo, 28, 66, shown, C_GOLD );
    text( &font_body, 30 + text_width( &font_logo, numbuf ), 104, "points", C_MUTED );

    if( res_timer > 100 )
    {
        sb_clear();
        if( G.n == 1 ) sb_add( rank_title[ solo_rank( res_best ) ] );
        else
        {
            bool human_won = false;
            for( int p = 0; p < G.n; p++ ) if( ( res_winner_mask & ( 1 << p ) ) && !G.bots[ p ] ) human_won = true;
            if( human_won ) sb_add( "Head Ranger" ); else sb_add( "Gone bush!" );
        }
        int sw = text_width( &font_title, sb ) + 16;
        fill_rect( 250 - sw, 126, sw, 30, make_color_rgba( 160, 40, 30, 220 ) );
        text( &font_title, 258 - sw, 127, sb, C_TEXT );
    }

    // the story under the permit
    sb_clear();
    if( G.n == 1 )
    {
        int r = solo_rank( res_best );
        sb_add( rank_blurb[ r ] );
        if( res_new_best ) sb_add( " New personal best!" );
        if( r < 5 ) { sb_add( " " ); sb_num( rank_min[ r + 1 ] - res_best ); sb_add( " more for " ); sb_add( rank_title[ r + 1 ] ); sb_add( "." ); }
    }
    else if( G.shared ) { reserve_name( G.seed, 0 ); sb_add( " thrives." ); }
    else
    {
        int w = 0;
        for( int p = 0; p < G.n; p++ ) if( res_winner_mask & ( 1 << p ) ) { w = p; break; }
        reserve_name( G.seed, w ); sb_add( " is the finest reserve in the land." );
    }
    wrapped( &font_body, 20, 172, 246, sb, C_TEXT, true );

    // score table
    int tx = 282, cw = 82;
    if( G.n == 1 ) cw = 110;
    int nx = tx + 150;
    for( int p = 0; p < G.n; p++ )
    {
        sb_clear(); sb_add( name_of( p ) );
        text_right( &font_body, nx + p * cw + cw - 14, 12, sb, player_color[ p ] );
    }
    int y = 32;
    int row_h = 17;
    for( int r = 0; r < 16; r++ )
    {
        sb_clear();
        int label_color = C_TEXT;
        if( r < 5 ) sb_add( card_name[ r * 3 + G.cards[ r ] ] );
        else if( r == 5 ) { sb_add( "Wildlife" ); label_color = C_GOLD; }
        else if( r < 11 ) sb_add( hab_name[ r - 6 ] );
        else if( r == 11 ) { sb_add( "Habitats + bonus" ); label_color = C_GOLD; }
        else if( r == 12 ) sb_add( "Sightings" );
        else if( r == 13 ) sb_add( "Seasons" );
        else if( r == 14 ) sb_add( "Ranger badges" );
        else { sb_add( "Total" ); label_color = C_GOLD; }
        if( r == 5 || r == 11 || r == 15 ) fill_rect( tx - 4, y - 1, nx + G.n * cw - tx, row_h, make_color_rgba( 255, 255, 255, 18 ) );
        if( r < 5 ) sprite( TEX_UI, R_UI_ICON_LION_16 + r, tx + 6, y + 8 );
        if( r >= 6 && r < 11 ) dot( tx + 6, y + 8, 10, hab_color[ r - 6 ] );
        int lx = tx + 18;
        if( r == 5 || r == 11 || r >= 12 ) lx = tx;
        text( &font_body, lx, y, sb, label_color );

        for( int p = 0; p < G.n; p++ )
        {
            int v = 0, bonus = 0;
            if( r < 5 ) v = fs_animal[ p * ANIMAL_COUNT + r ];
            else if( r == 5 ) { for( int a = 0; a < ANIMAL_COUNT; a++ ) v += fs_animal[ p * ANIMAL_COUNT + a ]; }
            else if( r < 11 ) { v = fs_hab[ p * HAB_COUNT + r - 6 ]; bonus = fs_bonus[ p * HAB_COUNT + r - 6 ]; }
            else if( r == 11 ) { for( int h = 0; h < HAB_COUNT; h++ ) v += fs_hab[ p * HAB_COUNT + h ]; v += fs_bonus_total[ p ]; }
            else if( r == 12 ) v = fs_sight_total[ p ];
            else if( r == 13 ) v = fs_season_total[ p ];
            else if( r == 14 ) v = G.badges[ p ];
            else v = fs_grand[ p ];
            int right = nx + p * cw + cw - 14;
            if( bonus > 0 ) { sb_clear(); sb_ch( '+' ); sb_num( bonus ); text( &font_body, right + 2, y, sb, C_GOOD ); }
            int c = C_TEXT;
            if( r == 15 ) c = C_GOLD;
            text_num_right( &font_body, right, y, v, c );
        }
        y += row_h;
    }

    int hx = 20;
    hx = hint( hx, 336, 'A', "Play again", C_MUTED );
    hx = hint( hx, 336, 'X', "New setup", C_MUTED );
    hint( hx, 336, 'B', "View reserves", C_MUTED );
}

// =============================================================================
//   HOW TO PLAY
// =============================================================================

#define RULE_PAGES 7
int rule_page;

void rule_page_text( int i )
{
    sb_clear();
    if( i == 0 )
    {
        sb_add( "You are a ranger building a game reserve. Over 20 turns you add landscape tiles and settle animals on them. " );
        sb_add( "Score points for the wildlife patterns on the five Wildlife cards and for your biggest connected habitat corridors.\n\n" );
        sb_add( "Your turn:\n1. Take one tile + animal pair from the Waterhole.\n2. Place the tile next to your reserve. Rotate it so habitats line up.\n" );
        sb_add( "3. Settle the animal on any empty tile showing that animal - or release it back into the bag." );
    }
    else if( i == 1 )
    {
        sb_add( "Dual tiles have two habitats and a choice of animals. Reserve tiles (the shield) have one habitat and one animal: " );
        sb_add( "settling an animal there earns a Ranger badge.\n\n" );
        sb_add( "Crowding at the waterhole: if all four animals on offer match, they are replaced automatically. " );
        sb_add( "If three match, you may replace those three for free once at the start of your turn." );
    }
    else if( i == 2 )
    {
        sb_add( "Ranger badges: spend one to take any tile with any animal, to replace any number of animals at the waterhole, " );
        sb_add( "or to move one of your animals to another tile that accepts it. Unspent badges are worth 1 point each.\n\n" );
        sb_add( "Seasons: four seasons of 5 turns, each favouring one habitat. When a season ends, you score 1 point per animal " );
        sb_add( "standing in your largest corridor of that habitat." );
    }
    else if( i == 3 )
    {
        sb_add( "Sightings: three public goals are drawn each game. The first ranger to achieve one scores +6 (everyone who gets it " );
        sb_add( "that same round too); later rangers score +3. Solo: +6 by turn 14, +3 after.\n\n" );
        sb_add( "Point previews show what each spot is worth, with binoculars when it would complete a Sighting." );
    }
    else if( i == 4 )
    {
        sb_add( "Scoring:\n- Wildlife cards: each species scores by its card (A, B or C, chosen at setup).\n" );
        sb_add( "- Habitat corridors: for each habitat, your largest group of connected tiles scores 1 per tile. Tiles connect when touching edges share a habitat.\n" );
        sb_add( "- Corridor bonus: 2 players +3 for the largest (tie +2 each); 3-4 players +4 largest, +2 second (tie for largest +3 each); solo +2 for each corridor of 6+.\n" );
        sb_add( "- Seasons, Sightings and Ranger badges as above." );
    }
    else if( i == 5 )
    {
        sb_add( "Shared reserve (2-4 rangers): everyone builds one reserve. Flags and collars show who laid each tile and settled each animal.\n" );
        sb_add( "- Herds are shared: each scoring group pays its herd leader in full and every other contributor half.\n" );
        sb_add( "- Corridors pay 1 per tile you laid in them.\n- Predator's Chase: settle a lion or leopard and you may chase one rival animal next to it to an empty tile within 2 spaces.\n" );
        sb_add( "- A badge can move any animal. Sightings pay +7 to the first ranger only." );
    }
    else
    {
        sb_add( "Controls:\nD-pad: move the cursor   A: choose / place   B: back / undo the turn\n" );
        sb_add( "L / R: rotate the tile, or look at other rangers' reserves\nX: spend a Ranger badge, release an animal, skip a chase\n" );
        sb_add( "Y: Field Guide (scores, cards, Sightings, Seasons)   Start: camp menu\n\n" );
        sb_add( "Your game is saved to the memory card after every turn." );
    }
}

void update_rules()
{
    int dx = dir_x() + dir_y();
    if( dx != 0 ) { rule_page = ( rule_page + dx + RULE_PAGES ) % RULE_PAGES; sfx( SND_SELECT ); }
    if( hit( in_a ) ) { rule_page = ( rule_page + 1 ) % RULE_PAGES; sfx( SND_SELECT ); }
    if( hit( in_b ) || hit( in_start ) ) { screen = rules_return; if( screen == SCR_GAME ) show_pause = true; sfx( SND_SELECT ); }
}

void draw_rules()
{
    draw_backdrop();
    fill_rect( 0, 0, SCREEN_W, SCREEN_H, make_color_rgba( 20, 12, 6, 200 ) );
    text( &font_title, 24, 8, "How to play Bushveld", C_GOLD );
    sb_clear(); sb_num( rule_page + 1 ); sb_add( " / " ); sb_num( RULE_PAGES );
    text_right( &font_body_lg, SCREEN_W - 24, 14, sb, C_MUTED );
    panel( 16, 44, SCREEN_W - 32, 280 );
    rule_page_text( rule_page );
    wrapped( &font_body_lg, 30, 56, SCREEN_W - 60, sb, C_TEXT, true );
    int hx = 20;
    hx = hint( hx, 336, 'A', "Next page", C_MUTED );
    hint( hx, 336, 'B', "Back", C_MUTED );
}

#endif

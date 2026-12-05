// Shared UI plumbing: colours, gamepad input, drawing primitives, text helpers,
// toasts/banners/floaters, sound and memory-card saves.
#ifndef UI_APP_H
#define UI_APP_H

#define SCREEN_W 640
#define SCREEN_H 360

#define SCR_TITLE   0
#define SCR_SETUP   1
#define SCR_GAME    2
#define SCR_RESULTS 3
#define SCR_RULES   4

int screen;
int frame;

// =============================================================================
//   COLOURS
// =============================================================================

int C_BG, C_PANEL, C_PANEL_HI, C_LINE, C_TEXT, C_MUTED, C_GOLD, C_ACCENT, C_GOOD, C_BAD, C_SHADE, C_WHITE;
ARR( int, player_color, MAX_PLAYERS );
ARR( int, hab_color, HAB_COUNT );
ARR( int, animal_color, ANIMAL_COUNT );

void init_colors()
{
    C_BG       = make_color_rgb( 29, 18, 10 );
    C_PANEL    = make_color_rgba( 48, 30, 16, 235 );
    C_PANEL_HI = make_color_rgba( 92, 60, 28, 240 );
    C_LINE     = make_color_rgba( 246, 234, 210, 60 );
    C_TEXT     = make_color_rgb( 246, 234, 210 );
    C_MUTED    = make_color_rgb( 190, 170, 140 );
    C_GOLD     = make_color_rgb( 243, 196, 99 );
    C_ACCENT   = make_color_rgb( 236, 166, 59 );
    C_GOOD     = make_color_rgb( 126, 200, 110 );
    C_BAD      = make_color_rgb( 230, 110, 90 );
    C_SHADE    = make_color_rgba( 0, 0, 0, 150 );
    C_WHITE    = color_white;
    for( int i = 0; i < MAX_PLAYERS; i++ ) player_color[ i ] = make_color_rgb( player_rgb[ i * 3 ], player_rgb[ i * 3 + 1 ], player_rgb[ i * 3 + 2 ] );
    for( int i = 0; i < HAB_COUNT; i++ ) hab_color[ i ] = make_color_rgb( hab_rgb[ i * 3 ], hab_rgb[ i * 3 + 1 ], hab_rgb[ i * 3 + 2 ] );
    for( int i = 0; i < ANIMAL_COUNT; i++ ) animal_color[ i ] = make_color_rgb( animal_rgb[ i * 3 ], animal_rgb[ i * 3 + 1 ], animal_rgb[ i * 3 + 2 ] );
}

int with_alpha( int color, int alpha )
{
    return ( color & 0x00FFFFFF ) | ( alpha << 24 );
}

// =============================================================================
//   INPUT (gamepad 1; values are frames held, so 1 = just pressed)
// =============================================================================

int in_left, in_right, in_up, in_down, in_a, in_b, in_x, in_y, in_l, in_r, in_start;

void read_input()
{
    select_gamepad( 0 );
    in_left = gamepad_left(); in_right = gamepad_right(); in_up = gamepad_up(); in_down = gamepad_down();
    in_a = gamepad_button_a(); in_b = gamepad_button_b(); in_x = gamepad_button_x(); in_y = gamepad_button_y();
    in_l = gamepad_button_l(); in_r = gamepad_button_r(); in_start = gamepad_button_start();
}

bool hit( int v ) { return v == 1; }

// pressed, or held long enough to auto-repeat
bool rep( int v ) { return v == 1 || ( v >= 20 && ( v - 20 ) % 6 == 0 ); }

// -1 / 0 / +1 from the D-pad, with repeat
int dir_x() { if( rep( in_left ) ) return -1; if( rep( in_right ) ) return 1; return 0; }
int dir_y() { if( rep( in_up ) ) return -1; if( rep( in_down ) ) return 1; return 0; }

// =============================================================================
//   SOUND
// =============================================================================

#define AMBIENCE_CHANNEL 15
bool sound_on;
bool ambience_playing;

void sfx( int id ) { if( sound_on ) play_sound( id ); }
void animal_call( int a ) { sfx( SND_CALL_LION + a ); }

void set_ambience( bool on )
{
    on = on && sound_on;
    if( on == ambience_playing ) return;
    ambience_playing = on;
    if( on ) play_sound_in_channel( SND_AMBIENCE, AMBIENCE_CHANNEL );
    else stop_channel( AMBIENCE_CHANNEL );
}

void init_sound()
{
    select_sound( SND_AMBIENCE );
    set_sound_loop( true );
    select_channel( AMBIENCE_CHANNEL );
    set_channel_volume( 3.0 );
    ambience_playing = false;
}

// =============================================================================
//   DRAWING PRIMITIVES
// =============================================================================

void fill_rect( int x, int y, int w, int h, int color )
{
    if( w <= 0 || h <= 0 ) return;
    select_texture( TEX_UI );
    select_region( R_UI_WHITE );
    set_multiply_color( color );
    set_drawing_scale( w / 8.0, h / 8.0 );
    draw_region_zoomed_at( x, y );
    set_multiply_color( color_white );
}

void frame_rect( int x, int y, int w, int h, int color )
{
    fill_rect( x, y, w, 1, color );
    fill_rect( x, y + h - 1, w, 1, color );
    fill_rect( x, y + 1, 1, h - 2, color );
    fill_rect( x + w - 1, y + 1, 1, h - 2, color );
}

void panel( int x, int y, int w, int h )
{
    fill_rect( x, y, w, h, C_PANEL );
    frame_rect( x, y, w, h, C_LINE );
}

void dot( int x, int y, int size, int color )
{
    select_texture( TEX_UI );
    select_region( R_UI_DOT );
    set_multiply_color( color );
    set_drawing_scale( size / 15.0, size / 15.0 );
    draw_region_zoomed_at( x, y );
    set_multiply_color( color_white );
}

void sprite( int texture, int region, int x, int y )
{
    select_texture( texture );
    select_region( region );
    draw_region_at( x, y );
}

void sprite_tinted( int texture, int region, int x, int y, int color )
{
    set_multiply_color( color );
    sprite( texture, region, x, y );
    set_multiply_color( color_white );
}

void sprite_scaled( int texture, int region, int x, int y, float scale )
{
    select_texture( texture );
    select_region( region );
    set_drawing_scale( scale, scale );
    draw_region_zoomed_at( x, y );
}

// =============================================================================
//   TEXT
// =============================================================================

ARR( int, sb, 1200 );     // general string builder
int sb_len;
ARR( int, numbuf, 16 );

void sb_clear() { sb_len = 0; sb[ 0 ] = 0; }
void sb_ch( int c ) { if( sb_len < 1198 ) { sb[ sb_len ] = c; sb_len++; sb[ sb_len ] = 0; } }
void sb_add( int* s ) { while( *s ) { sb_ch( *s ); s++; } }
void sb_num( int n ) { itoa( n, numbuf, 10 ); sb_add( numbuf ); }
void sb_signed( int n ) { if( n > 0 ) sb_ch( '+' ); sb_num( n ); }

void str_copy( int* dst, int* src, int max )
{
    int i = 0;
    while( src[ i ] && i < max - 1 ) { dst[ i ] = src[ i ]; i++; }
    dst[ i ] = 0;
}

int str_len( int* s ) { int n = 0; while( s[ n ] ) n++; return n; }

void text( font_info* f, int x, int y, int* s, int color )
{
    set_multiply_color( color );
    draw_text( f, x, y, s );
    set_multiply_color( color_white );
}

void text_right( font_info* f, int right, int y, int* s, int color ) { text( f, right - text_width( f, s ), y, s, color ); }
void text_center( font_info* f, int cx, int y, int* s, int color ) { text( f, cx - text_width( f, s ) / 2, y, s, color ); }

void text_num( font_info* f, int x, int y, int n, int color )
{
    itoa( n, numbuf, 10 );
    text( f, x, y, numbuf, color );
}

void text_num_right( font_info* f, int right, int y, int n, int color )
{
    itoa( n, numbuf, 10 );
    text_right( f, right, y, numbuf, color );
}

void draw_span( font_info* f, int x, int y, int* s, int n )
{
    select_texture( f->texture );
    for( int i = 0; i < n; i++ )
    {
        int g = glyph_index( s[ i ] );
        select_region( f->first_region + g );
        draw_region_at( x, y );
        x += f->advances[ g ];
    }
}

// word-wrapped text; returns the y below the last line (draw = false only measures)
int wrapped( font_info* f, int x, int y, int w, int* s, int color, bool draw )
{
    set_multiply_color( color );
    int start = 0, i = 0, lx = 0, last_space = -1;

    while( s[ i ] )
    {
        if( s[ i ] == '\n' )
        {
            if( draw ) draw_span( f, x, y, &s[ start ], i - start );
            y += f->line_height;
            i++; start = i; lx = 0; last_space = -1;
            continue;
        }
        if( s[ i ] == ' ' ) last_space = i;
        lx += f->advances[ glyph_index( s[ i ] ) ];
        if( lx > w && last_space > start )
        {
            if( draw ) draw_span( f, x, y, &s[ start ], last_space - start );
            y += f->line_height;
            start = last_space + 1; i = start; lx = 0; last_space = -1;
            continue;
        }
        i++;
    }

    if( i > start )
    {
        if( draw ) draw_span( f, x, y, &s[ start ], i - start );
        y += f->line_height;
    }
    set_multiply_color( color_white );
    return y;
}

// a gamepad button badge; returns its width
int button_badge( int x, int y, int letter )
{
    int c = make_color_rgb( 110, 190, 90 );
    if( letter == 'B' ) c = make_color_rgb( 220, 90, 70 );
    if( letter == 'X' ) c = make_color_rgb( 80, 140, 220 );
    if( letter == 'Y' ) c = make_color_rgb( 230, 190, 60 );
    if( letter == 'L' || letter == 'R' || letter == 'S' )
    {
        c = make_color_rgb( 150, 140, 120 );
        int w = 18;
        if( letter == 'S' ) w = 34;
        fill_rect( x, y + 2, w, 15, c );
        ARR( int, t, 6 );
        t[ 0 ] = letter; t[ 1 ] = 0;
        if( letter == 'S' ) { t[ 0 ] = 'S'; t[ 1 ] = 't'; t[ 2 ] = 'a'; t[ 3 ] = 'r'; t[ 4 ] = 't'; t[ 5 ] = 0; }
        text_center( &font_body, x + w / 2, y + 1, t, C_BG );
        return w;
    }
    dot( x + 8, y + 9, 17, c );
    ARR( int, t2, 2 );
    t2[ 0 ] = letter; t2[ 1 ] = 0;
    text_center( &font_body, x + 8, y + 1, t2, C_BG );
    return 17;
}

// "(A) label" hint; returns x after it
int hint( int x, int y, int letter, int* label, int color )
{
    x += button_badge( x, y, letter ) + 4;
    text( &font_body, x, y + 1, label, color );
    return x + text_width( &font_body, label ) + 14;
}

int hint_width( int letter, int* label )
{
    int w = 17;
    if( letter == 'L' || letter == 'R' ) w = 18;
    if( letter == 'S' ) w = 34;
    return w + 4 + text_width( &font_body, label ) + 14;
}

// =============================================================================
//   TOASTS, BANNERS AND FLOATERS
// =============================================================================

#define TOAST_MAX 3
#define TOAST_LEN 200
ARR( int, toast_text, TOAST_MAX * TOAST_LEN );
ARR( int, toast_time, TOAST_MAX );

void toast( int* s )
{
    // push down; newest on top
    for( int i = TOAST_MAX - 1; i > 0; i-- )
    {
        str_copy( &toast_text[ i * TOAST_LEN ], &toast_text[ ( i - 1 ) * TOAST_LEN ], TOAST_LEN );
        toast_time[ i ] = toast_time[ i - 1 ];
    }
    str_copy( toast_text, s, TOAST_LEN );
    toast_time[ 0 ] = 240;
}

void clear_toasts() { for( int i = 0; i < TOAST_MAX; i++ ) toast_time[ i ] = 0; }

void draw_toasts( int cx, int y )
{
    for( int i = 0; i < TOAST_MAX; i++ )
    {
        if( toast_time[ i ] <= 0 ) continue;
        toast_time[ i ] = toast_time[ i ] - 1;
        int* s = &toast_text[ i * TOAST_LEN ];
        int w = 440;
        int bottom = wrapped( &font_body, 0, 0, w - 20, s, 0, false );
        int tw = text_width( &font_body, s ) + 20;
        if( tw < w ) w = tw;
        int h = bottom + 8;
        int alpha = 235;
        if( toast_time[ i ] < 20 ) alpha = toast_time[ i ] * 11;
        fill_rect( cx - w / 2, y, w, h, with_alpha( C_PANEL_HI, alpha ) );
        wrapped( &font_body, cx - w / 2 + 10, y + 4, w - 20, s, with_alpha( C_TEXT, alpha ), true );
        y += h + 4;
    }
}

// big centred announcements, shown one after another
#define BANNER_MAX 6
ARR( int, banner_title, BANNER_MAX * 64 );
ARR( int, banner_sub, BANNER_MAX * 120 );
ARR( int, banner_icon, BANNER_MAX );     // UI region or NONE
int banner_n;
int banner_time;

void banner( int* title, int* sub, int icon )
{
    if( banner_n >= BANNER_MAX ) return;
    str_copy( &banner_title[ banner_n * 64 ], title, 64 );
    str_copy( &banner_sub[ banner_n * 120 ], sub, 120 );
    banner_icon[ banner_n ] = icon;
    if( banner_n == 0 ) banner_time = 150;
    banner_n++;
}

bool banner_busy() { return banner_n > 0; }

void draw_banner( int cx, int cy )
{
    if( banner_n == 0 ) return;
    banner_time--;
    int t = 150 - banner_time;
    int alpha = 240;
    if( t < 12 ) alpha = t * 20;
    if( banner_time < 15 ) alpha = banner_time * 16;
    int w = 380, h = 64;
    fill_rect( cx - w / 2, cy - h / 2, w, h, with_alpha( make_color_rgb( 40, 24, 10 ), alpha ) );
    frame_rect( cx - w / 2, cy - h / 2, w, h, with_alpha( C_GOLD, alpha ) );
    int* title = banner_title;
    int tw = text_width( &font_title, title );
    int x = cx - tw / 2;
    if( banner_icon[ 0 ] != NONE ) { x += 14; set_multiply_color( with_alpha( C_WHITE, alpha ) ); sprite( TEX_UI, banner_icon[ 0 ], x - 18, cy - 15 ); }
    text( &font_title, x, cy - 30, title, with_alpha( C_GOLD, alpha ) );
    text_center( &font_body_lg, cx, cy + 4, banner_sub, with_alpha( C_TEXT, alpha ) );

    if( banner_time <= 0 )
    {
        for( int i = 1; i < banner_n; i++ )
        {
            str_copy( &banner_title[ ( i - 1 ) * 64 ], &banner_title[ i * 64 ], 64 );
            str_copy( &banner_sub[ ( i - 1 ) * 120 ], &banner_sub[ i * 120 ], 120 );
            banner_icon[ i - 1 ] = banner_icon[ i ];
        }
        banner_n--;
        banner_time = 150;
    }
}

// rising "+5 Pride" labels over a board cell
#define FLOATER_MAX 3
ARR( int, floater_cell, FLOATER_MAX );
ARR( int, floater_time, FLOATER_MAX );
ARR( int, floater_text, FLOATER_MAX * 48 );

void floater( int cell, int* s )
{
    for( int i = FLOATER_MAX - 1; i > 0; i-- )
    {
        floater_cell[ i ] = floater_cell[ i - 1 ];
        floater_time[ i ] = floater_time[ i - 1 ];
        str_copy( &floater_text[ i * 48 ], &floater_text[ ( i - 1 ) * 48 ], 48 );
    }
    floater_cell[ 0 ] = cell;
    floater_time[ 0 ] = 100;
    str_copy( floater_text, s, 48 );
}

void clear_effects()
{
    clear_toasts();
    banner_n = 0;
    for( int i = 0; i < FLOATER_MAX; i++ ) floater_time[ i ] = 0;
}

#endif

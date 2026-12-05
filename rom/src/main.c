// Bushveld for Vircon32 — Phase 2 asset viewer.
// Shows every generated asset (tiles at three sizes, tokens, icons, fonts, landscape)
// and plays every sound, to check the art and sound pipeline before the game is ported.
//
// Controls (emulator keyboard in brackets):
//   L / R  [Q / W]        board tile size
//   Left / Right [arrows] choose a sound;  A [X] play it
//   B [Z]                 ambience loop on/off

#include "video.h"
#include "audio.h"
#include "input.h"
#include "time.h"
#include "string.h"
#include "math.h"
#include "gen/assets.h"
#include "text.h"
#include "tiles.h"

#define AMBIENCE_CHANNEL 15

int col_bg;
int col_gold;
int col_cream;
int col_teal;
int col_orange;

// axial offsets of the six neighbours (DIRS in js/core.js)
int[ 12 ] dirs = { 1, -1,  1, 0,  0, 1,  -1, 1,  -1, 0,  0, -1 };

void draw_board( int size, int cx, int cy, int frame )
{
    int hex_px = tile_hex_px[ size ];
    int x, y;
    int[ 3 ] a;

    // centre: a settled reserve
    draw_tile( size, cx, cy, HAB_SAVANNA, NO_HABITAT, 0, a, 0, ANIMAL_LION, NO_OWNER );

    hex_to_pixel( dirs[ 0 ], dirs[ 1 ], hex_px, &x, &y );
    a[ 0 ] = ANIMAL_LION; a[ 1 ] = ANIMAL_LEOPARD;
    draw_tile( size, cx + x, cy + y, HAB_SAVANNA, HAB_FOREST, 0, a, 2, NO_TOKEN, NO_OWNER );

    hex_to_pixel( dirs[ 2 ], dirs[ 3 ], hex_px, &x, &y );
    a[ 0 ] = ANIMAL_ELEPHANT; a[ 1 ] = ANIMAL_RHINO; a[ 2 ] = ANIMAL_BUFFALO;
    draw_tile( size, cx + x, cy + y, HAB_WETLAND, HAB_KAROO, 1, a, 3, NO_TOKEN, NO_OWNER );

    hex_to_pixel( dirs[ 4 ], dirs[ 5 ], hex_px, &x, &y );
    a[ 0 ] = ANIMAL_RHINO;
    draw_tile( size, cx + x, cy + y, HAB_FYNBOS, NO_HABITAT, 0, a, 1, NO_TOKEN, NO_OWNER );
    int hint_x = cx + x, hint_y = cy + y;

    hex_to_pixel( dirs[ 6 ], dirs[ 7 ], hex_px, &x, &y );
    draw_tile( size, cx + x, cy + y, HAB_FOREST, HAB_WETLAND, 2, a, 0, ANIMAL_ELEPHANT, col_teal );
    draw_owner_flag( size, cx + x, cy + y, col_orange );

    hex_to_pixel( dirs[ 8 ], dirs[ 9 ], hex_px, &x, &y );
    a[ 0 ] = ANIMAL_LEOPARD; a[ 1 ] = ANIMAL_BUFFALO;
    draw_tile( size, cx + x, cy + y, HAB_KAROO, HAB_FYNBOS, 4, a, 2, NO_TOKEN, NO_OWNER );

    hex_to_pixel( dirs[ 10 ], dirs[ 11 ], hex_px, &x, &y );
    a[ 0 ] = ANIMAL_BUFFALO;
    draw_tile( size, cx + x, cy + y, HAB_WETLAND, NO_HABITAT, 0, a, 1, NO_TOKEN, NO_OWNER );

    // placement hint and a pulsing cursor ring
    draw_hex_highlight( size, hint_x, hint_y, true, make_color_rgba( 255, 241, 194, 70 ) );
    int pulse = 160 + (int)( 95 * sin( frame * 0.1 ) );
    hex_to_pixel( dirs[ 0 ], dirs[ 1 ], hex_px, &x, &y );
    draw_hex_highlight( size, cx + x, cy + y, false, make_color_rgba( 243, 196, 99, pulse ) );
}

void draw_region_of( int texture, int region, int x, int y )
{
    select_texture( texture );
    select_region( region );
    draw_region_at( x, y );
}

void draw_icons( int y )
{
    int x = 336;

    for( int i = 0; i < ANIMAL_COUNT; i++ )
    {
        draw_region_of( TEX_UI, R_UI_ICON_LION_16 + i, x + 8, y );
        draw_region_of( TEX_UI, R_UI_ICON_LION_24 + i, x + 8, y + 22 );
        x += 24;
    }

    x += 6;
    for( int i = 0; i < 5; i++ )
    {
        draw_region_of( TEX_UI, R_UI_SEASON_0 + i, x + 12, y );
        x += 26;
    }

    draw_region_of( TEX_UI, R_UI_BINO, 350, y + 50 );
    set_multiply_color( col_gold );
    draw_region_of( TEX_UI, R_UI_BTN_PICK, 380, y + 50 );
    draw_region_of( TEX_UI, R_UI_BTN_CULL, 408, y + 50 );
    draw_region_of( TEX_UI, R_UI_BTN_MOVE, 436, y + 50 );
    set_multiply_color( color_white );
    draw_region_of( TEX_UI, R_UI_BTN_BOOK, 464, y + 50 );
    draw_region_of( TEX_UI, R_UI_SHIELD, 488, y + 50 );
    draw_region_of( TEX_UI, R_UI_MODE_OWN, 520, y + 50 );
    draw_region_of( TEX_UI, R_UI_MODE_SHARED, 558, y + 50 );
}

void draw_market( int y )
{
    int[ 3 ] a;
    a[ 0 ] = ANIMAL_ELEPHANT; a[ 1 ] = ANIMAL_BUFFALO;
    draw_tile( TILE_SIZE_LG, 380, y, HAB_WETLAND, HAB_SAVANNA, 0, a, 2, NO_TOKEN, NO_OWNER );
    a[ 0 ] = ANIMAL_LEOPARD;
    draw_tile( TILE_SIZE_LG, 452, y, HAB_FOREST, NO_HABITAT, 0, a, 1, NO_TOKEN, NO_OWNER );
    a[ 0 ] = ANIMAL_LION; a[ 1 ] = ANIMAL_RHINO; a[ 2 ] = ANIMAL_ELEPHANT;
    draw_tile( TILE_SIZE_LG, 524, y, HAB_KAROO, HAB_FYNBOS, 5, a, 3, NO_TOKEN, NO_OWNER );
    a[ 0 ] = ANIMAL_RHINO;
    draw_tile( TILE_SIZE_LG, 596, y, HAB_SAVANNA, HAB_WETLAND, 3, a, 1, NO_TOKEN, NO_OWNER );

    draw_region_of( TEX_UI, R_UI_TOKEN_RHINO_44, 380, y + 52 );
    draw_region_of( TEX_UI, R_UI_TOKEN_LION_44, 452, y + 52 );
    draw_region_of( TEX_UI, R_UI_TOKEN_LEOPARD_44, 524, y + 52 );
    draw_region_of( TEX_UI, R_UI_TOKEN_BUFFALO_44, 596, y + 52 );
}

void main()
{
    col_bg     = make_color_rgb( 29, 18, 10 );
    col_gold   = make_color_rgb( 243, 196, 99 );
    col_cream  = make_color_rgb( 246, 234, 210 );
    col_teal   = make_color_rgb( 47, 158, 143 );
    col_orange = make_color_rgb( 232, 100, 44 );

    define_asset_regions();

    select_sound( SND_AMBIENCE );
    set_sound_loop( true );
    select_channel( AMBIENCE_CHANNEL );
    set_channel_volume( 3.0 );

    int size = TILE_SIZE_MD;
    int sound = 0;
    bool ambience = false;
    int[ 80 ] line;
    int[ 12 ] number;
    int[ 10 ] extras = { CH_MIDDOT, ' ', CH_EMDASH, ' ', CH_RSQUO, CH_EACUTE, ' ', CH_TIMES, CH_STAR, 0 };

    while( true )
    {
        // ---- input
        select_gamepad( 0 );
        if( gamepad_button_l() == 1 && size > 0 ) size--;
        if( gamepad_button_r() == 1 && size < 2 ) size++;
        if( gamepad_left() == 1 )  sound = ( sound + SND_COUNT - 1 ) % SND_COUNT;
        if( gamepad_right() == 1 ) sound = ( sound + 1 ) % SND_COUNT;

        if( gamepad_button_a() == 1 )
        {
            if( sound == SND_AMBIENCE ) sound = 0;
            play_sound( sound );
        }

        if( gamepad_button_b() == 1 )
        {
            ambience = !ambience;
            if( ambience ) play_sound_in_channel( SND_AMBIENCE, AMBIENCE_CHANNEL );
            else stop_channel( AMBIENCE_CHANNEL );
        }

        // ---- draw
        clear_screen( col_bg );
        draw_region_of( TEX_LANDSCAPE, R_LANDSCAPE_MAIN, 0, 360 - 214 );

        draw_text_shadowed( &font_logo, 14, 0, "Bushveld", col_gold );
        draw_text_shadowed( &font_body, 18, 62, "Vircon32 asset check", col_cream );

        draw_board( size, 160, 210, get_frame_counter() );
        draw_market( 58 );
        draw_icons( 168 );

        draw_text_shadowed( &font_title, 336, 232, "The Big Five", col_gold );
        draw_text_shadowed( &font_body_lg, 336, 262, "Lions want prides of three", col_cream );
        draw_text_shadowed( &font_body, 336, 284, extras, col_cream );

        strcpy( line, "Sound: " );
        strcat( line, sound_names[ sound ] );
        strcat( line, "   (Left/Right, A plays)" );
        draw_text_shadowed( &font_body, 336, 306, line, col_cream );

        strcpy( line, "Tile size: " );
        itoa( tile_hex_px[ size ], number, 10 );
        strcat( line, number );
        strcat( line, "px (L/R)   Ambience: " );
        if( ambience ) strcat( line, "on" );   // (Vircon32 C has no ?: operator)
        else strcat( line, "off" );
        strcat( line, " (B)" );
        draw_text_shadowed( &font_body, 336, 324, line, col_cream );

        end_frame();
    }
}

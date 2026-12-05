// Drawing hex tiles from the layered sprites in the tiles_* textures.
// Mirrors tileMarkup() in js/art.js: body (one habitat, or two halves), shade, reserve mark,
// then either the settled token or the 1-3 animal slots.
#ifndef TILES_H
#define TILES_H

#include "video.h"
#include "math.h"
#include "gen/assets.h"

#define NO_HABITAT -1
#define NO_TOKEN   -1
#define NO_OWNER    0   // owner colours are opaque, so 0 (transparent black) means "none"

// art.js slot offsets at the web's hex size of 52 (for 1, 2 and 3 slots)
int[ 6 ] slot_offsets_1 = { 0, 0, 0, 0, 0, 0 };
int[ 6 ] slot_offsets_2 = { -12, 0, 12, 0, 0, 0 };
int[ 6 ] slot_offsets_3 = { -13, 7, 13, 7, 0, -14 };

// pointy-top axial coordinates to the pixel offset of the hex centre
void hex_to_pixel( int q, int r, int hex_px, int* x, int* y )
{
    *x = (int)round( hex_px * 1.7320508 * ( q + r * 0.5 ) );
    *y = (int)round( hex_px * 1.5 * r );
}

void draw_layer( int region, int x, int y )
{
    select_region( region );
    draw_region_at( x, y );
}

// size: TILE_SIZE_*; hab2 = NO_HABITAT for a single-habitat (reserve) tile;
// rot 0-5 is the edge rotation of a dual tile; animals[] are the slot options;
// token = settled animal or NO_TOKEN; owner_color tints the shared-reserve collar
void draw_tile( int size, int x, int y, int hab1, int hab2, int rot, int* animals, int animal_count, int token, int owner_color )
{
    select_texture( tile_textures[ size ] );
    draw_layer( TL_SHADOW, x, y );

    if( hab2 == NO_HABITAT )
      draw_layer( TL_HAB_SAVANNA + hab1, x, y );

    else
    {
        draw_layer( TL_HALF_SAVANNA_0 + hab1 * 6 + rot, x, y );
        draw_layer( TL_HALF_SAVANNA_0 + hab2 * 6 + ( rot + 3 ) % 6, x, y );
        draw_layer( TL_DIVIDER_0 + rot % 3, x, y );
    }

    draw_layer( TL_SHADE, x, y );

    if( hab2 == NO_HABITAT )
      draw_layer( TL_RESERVE, x, y );

    if( token != NO_TOKEN )
    {
        if( owner_color != NO_OWNER )
        {
            set_multiply_color( owner_color );
            draw_layer( TL_COLLAR, x, y );
            set_multiply_color( color_white );
            draw_layer( TL_COLLAR_RIM, x, y );
        }

        draw_layer( TL_TOKEN_LION + token, x, y );
        return;
    }

    int* offsets = slot_offsets_1;
    if( animal_count == 2 ) offsets = slot_offsets_2;
    if( animal_count == 3 ) offsets = slot_offsets_3;
    int hex_px = tile_hex_px[ size ];

    for( int i = 0; i < animal_count; i++ )
    {
        int dx = offsets[ i * 2 ] * hex_px / 52;
        int dy = offsets[ i * 2 + 1 ] * hex_px / 52;
        draw_layer( TL_SLOT_LION + animals[ i ], x + dx, y + dy );
    }
}

// shared-reserve flag in the tile's lower-left corner
void draw_owner_flag( int size, int x, int y, int owner_color )
{
    int hex_px = tile_hex_px[ size ];
    x -= hex_px / 2;
    y += hex_px / 2;
    select_texture( tile_textures[ size ] );
    draw_layer( TL_FLAG_POLE, x, y );
    set_multiply_color( owner_color );
    draw_layer( TL_FLAG_CLOTH, x, y );
    set_multiply_color( color_white );
}

// tinted hex overlay: ring for the cursor, fill for placement hints
void draw_hex_highlight( int size, int x, int y, bool filled, int color )
{
    select_texture( tile_textures[ size ] );
    set_multiply_color( color );

    if( filled ) draw_layer( TL_HL_FILL, x, y );
    else draw_layer( TL_HL_RING, x, y );

    set_multiply_color( color_white );
}

#endif

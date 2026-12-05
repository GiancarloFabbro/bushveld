// Bitmap text drawing with the proportional fonts rendered by tools/gen-assets.mjs.
// Strings are 0-terminated int arrays (Vircon32 C); codes 128+ are the CH_* extras.
#ifndef TEXT_H
#define TEXT_H

#include "video.h"
#include "gen/assets.h"

int glyph_index( int c )
{
    if( c >= 32 && c < 127 )
      return c - 32;

    if( c >= 128 && c < 128 + FONT_EXTRA_CHARS )
      return 95 + c - 128;

    return '?' - 32;
}

// width in pixels of the first line of text
int text_width( font_info* font, int* text )
{
    int width = 0;

    while( *text && *text != '\n' )
    {
        width += font->advances[ glyph_index( *text ) ];
        ++text;
    }

    return width;
}

// draws text with its top-left corner at (x, y); '\n' starts a new line
void draw_text( font_info* font, int x, int y, int* text )
{
    int previous_texture = get_selected_texture();
    select_texture( font->texture );
    int start_x = x;

    while( *text )
    {
        if( *text == '\n' )
        {
            x = start_x;
            y += font->line_height;
        }

        else
        {
            int glyph = glyph_index( *text );
            select_region( font->first_region + glyph );
            draw_region_at( x, y );
            x += font->advances[ glyph ];
        }

        ++text;
    }

    select_texture( previous_texture );
}

void draw_text_centered( font_info* font, int center_x, int y, int* text )
{
    draw_text( font, center_x - text_width( font, text ) / 2, y, text );
}

// coloured text with a 1-pixel dark drop shadow, for legibility over art
void draw_text_shadowed( font_info* font, int x, int y, int* text, int color )
{
    set_multiply_color( make_color_rgba( 0, 0, 0, 170 ) );
    draw_text( font, x + 1, y + 1, text );
    set_multiply_color( color );
    draw_text( font, x, y, text );
    set_multiply_color( color_white );
}

#endif
